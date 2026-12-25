<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\CreateMomoPaymentRequest;
use App\Models\Order;
use App\Models\Payment;
use App\Services\MomoPaymentService;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class MomoPaymentController extends Controller
{
    public function __construct(private readonly MomoPaymentService $momo) {}

    public function initialize(CreateMomoPaymentRequest $request): JsonResponse
    {
        if (! $this->momo->isConfigured()) {
            return response()->json(['message' => 'MoMo chưa được cấu hình trên máy chủ.'], 503);
        }

        $user = $request->user();
        $order = Order::query()
            ->whereKey($request->validated('order_id'))
            ->firstOrFail();

        [$payment, $isNewPayment] = DB::transaction(function () use ($order, $user) {
            $lockedOrder = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            abort_unless($lockedOrder->user_id === $user->id, 403, 'Bạn không có quyền thanh toán đơn hàng này.');
            abort_unless($lockedOrder->payment_method === Order::PAYMENT_MOMO, 422, 'Đơn hàng không được tạo với phương thức MoMo.');
            abort_unless($lockedOrder->status !== Order::STATUS_CANCELLED, 422, 'Không thể thanh toán đơn hàng đã hủy.');
            abort_unless($lockedOrder->payment_status !== Order::PAYMENT_PAID, 422, 'Đơn hàng đã được thanh toán.');

            $stockReservedUntil = $lockedOrder->stock_reserved_until
                ?? $lockedOrder->created_at->copy()->addMinutes(max(1, (int) config('services.momo.stock_hold_minutes', 30)));
            if ($lockedOrder->stock_reserved_until === null) {
                $lockedOrder->update(['stock_reserved_until' => $stockReservedUntil]);
            }
            abort_unless($stockReservedUntil->isFuture(), 422, 'Thời hạn giữ tồn kho của đơn hàng đã hết.');

            $amount = $this->momo->amountInVnd((string) $lockedOrder->final_amount);
            abort_unless($amount !== null && $amount > 0, 422, 'Tổng tiền MoMo phải là số nguyên VND lớn hơn 0.');

            $activePayment = $lockedOrder->payments()
                ->where(function ($query) {
                    $query->whereIn('status', [
                        Payment::STATUS_PENDING,
                        Payment::STATUS_PROCESSING,
                        Payment::STATUS_NEEDS_REVIEW,
                    ])->orWhere(function ($query) {
                        $query->whereNotNull('gateway_request_sent_at')
                            ->whereNull('initiation_rejected_at')
                            ->whereNull('paid_at')
                            ->where('status', Payment::STATUS_FAILED);
                    });
                })
                ->latest('id')
                ->first();

            if ($activePayment) {
                $expiresAt = $activePayment->expires_at
                    ?? $activePayment->created_at->copy()->addMinutes(max(1, (int) config('services.momo.payment_window_minutes', 15)));
                if ($activePayment->status === Payment::STATUS_PENDING
                    && $activePayment->pay_url !== null
                    && $expiresAt->isFuture()) {
                    return [$activePayment, false];
                }

                $nextReconciliationAt = $activePayment->next_reconciliation_at;
                if ($nextReconciliationAt === null || $nextReconciliationAt->isPast()) {
                    $nextReconciliationAt = now();
                }

                $activePayment->update([
                    'status' => Payment::STATUS_PROCESSING,
                    'expires_at' => $expiresAt,
                    'next_reconciliation_at' => $expiresAt->isFuture() && $activePayment->pay_url === null
                        ? $expiresAt
                        : $nextReconciliationAt,
                ]);

                return [$activePayment->fresh(), false];
            }

            $paymentExpiresAt = now()->addMinutes(max(1, (int) config('services.momo.payment_window_minutes', 15)));
            if ($stockReservedUntil->lt($paymentExpiresAt)) {
                $paymentExpiresAt = $stockReservedUntil;
            }

            $payment = $lockedOrder->payments()->create([
                'provider' => 'momo',
                'request_id' => (string) Str::uuid(),
                'gateway_order_id' => 'PAY-'.(string) Str::uuid(),
                'amount' => $lockedOrder->final_amount,
                'status' => Payment::STATUS_PENDING,
                'expires_at' => $paymentExpiresAt,
            ]);

            return [$payment, true];
        });

        if (! $isNewPayment) {
            if ($payment->pay_url !== null && $payment->expires_at?->isFuture()) {
                return $this->paymentInitializedResponse($payment);
            }

            return response()->json([
                'message' => 'Giao dịch trước đó đang được đối soát. Không tạo giao dịch mới khi kết quả chưa xác định.',
                'data' => $this->paymentData($payment),
            ], 202);
        }

        $payment->update([
            'gateway_request_sent_at' => now(),
            'next_reconciliation_at' => $payment->expires_at,
        ]);

        if ($payment->pay_url !== null) {
            return $this->paymentInitializedResponse($payment);
        }

        try {
            $response = $this->momo->createPaymentRequest($order, $payment);
        } catch (ConnectionException) {
            $this->markProcessing($payment, $payment->expires_at);

            return response()->json([
                'message' => 'Chưa xác định được kết quả khởi tạo thanh toán. Hãy kiểm tra trạng thái trước khi thử lại.',
                'data' => $this->paymentData($payment->fresh()),
            ], 202);
        }

        $gatewayData = $response->json();
        if (! is_array($gatewayData)
            || ! $this->momo->hasValidGatewaySignature($gatewayData)
            || ! $this->momo->matchesPaymentResponse($gatewayData, $payment)) {
            $this->markProcessing($payment, $payment->expires_at);

            return response()->json([
                'message' => 'Không thể xác minh phản hồi MoMo; giao dịch đang được giữ ở trạng thái xử lý.',
                'data' => $this->paymentData($payment->fresh()),
            ], 502);
        }

        $resultCode = filter_var($gatewayData['resultCode'] ?? null, FILTER_VALIDATE_INT);
        if ($resultCode !== 0) {
            DB::transaction(function () use ($payment, $resultCode) {
                $lockedPayment = Payment::query()->whereKey($payment->id)->lockForUpdate()->firstOrFail();
                if (! in_array($lockedPayment->status, [Payment::STATUS_SUCCESS, Payment::STATUS_EXPIRED], true)) {
                    $lockedPayment->update([
                        'status' => Payment::STATUS_FAILED,
                        'result_code' => $resultCode,
                        'initiation_rejected_at' => now(),
                        'next_reconciliation_at' => null,
                    ]);
                }
            });

            return response()->json([
                'message' => 'MoMo không thể khởi tạo giao dịch.',
                'data' => $this->paymentData($payment->fresh()),
            ], 422);
        }

        if (! $this->momo->hasTrustedPayUrl($gatewayData['payUrl'] ?? null)) {
            $this->markProcessing($payment, $payment->expires_at);

            return response()->json([
                'message' => 'MoMo trả về liên kết thanh toán không hợp lệ; giao dịch đang được giữ ở trạng thái xử lý.',
                'data' => $this->paymentData($payment->fresh()),
            ], 502);
        }

        DB::transaction(function () use ($payment, $gatewayData) {
            $lockedPayment = Payment::query()->whereKey($payment->id)->lockForUpdate()->firstOrFail();
            $lockedPayment->update([
                'pay_url' => $gatewayData['payUrl'],
                'gateway_accepted_at' => now(),
                'status' => in_array($lockedPayment->status, [Payment::STATUS_SUCCESS, Payment::STATUS_EXPIRED], true)
                    ? $lockedPayment->status
                    : Payment::STATUS_PENDING,
            ]);
        });

        return $this->paymentInitializedResponse($payment->fresh());
    }

    public function ipn(Request $request): JsonResponse
    {
        $payload = $request->all();
        if (! $this->momo->isConfigured()
            || ! $this->momo->isValidIpnSignature($payload)
            || ($payload['partnerCode'] ?? null) !== config('services.momo.partner_code')) {
            return $this->ipnFailure('Invalid MoMo notification.');
        }

        $payment = Payment::query()
            ->where('provider', 'momo')
            ->where('request_id', $payload['requestId'] ?? '')
            ->where('gateway_order_id', $payload['orderId'] ?? '')
            ->first();

        if (! $payment) {
            return $this->ipnFailure('Payment not found.');
        }

        $amount = $this->momo->amountInVnd((string) ($payload['amount'] ?? ''));
        if ($amount === null || $amount !== $this->momo->amountInVnd((string) $payment->amount)) {
            return $this->ipnFailure('Payment amount mismatch.');
        }

        $resultCode = filter_var($payload['resultCode'] ?? null, FILTER_VALIDATE_INT);
        if ($resultCode === false || $resultCode === null) {
            return $this->ipnFailure('Invalid MoMo result code.');
        }

        $classification = $this->momo->classifyResultCode((int) $resultCode);

        if ($classification === MomoPaymentService::RESULT_SUCCESS
            && (! isset($payload['transId'])
                || ! ctype_digit((string) $payload['transId'])
                || (string) $payload['transId'] === '0')) {
            return $this->ipnFailure('Missing MoMo transaction ID.');
        }

        DB::transaction(function () use ($payment, $payload, $resultCode, $classification) {
            $order = Order::query()->whereKey($payment->order_id)->lockForUpdate()->firstOrFail();
            $lockedPayment = Payment::query()->whereKey($payment->id)->lockForUpdate()->firstOrFail();

            if (in_array($lockedPayment->status, [Payment::STATUS_SUCCESS, Payment::STATUS_EXPIRED], true)) {
                return;
            }

            if ($classification === MomoPaymentService::RESULT_SUCCESS) {
                $hasOtherSuccessfulPayment = $order->payments()
                    ->whereKeyNot($lockedPayment->id)
                    ->where('status', Payment::STATUS_SUCCESS)
                    ->exists();

                if ($order->payment_status === Order::PAYMENT_PAID || $hasOtherSuccessfulPayment) {
                    $lockedPayment->update([
                        'transaction_id' => isset($payload['transId']) ? (string) $payload['transId'] : null,
                        'result_code' => $resultCode,
                        'status' => Payment::STATUS_NEEDS_REVIEW,
                        'paid_at' => $lockedPayment->paid_at ?? now(),
                        'next_reconciliation_at' => null,
                    ]);

                    logger()->warning('MoMo IPN reported a duplicate/late successful payment for an already-paid order.', [
                        'order_id' => $order->id,
                        'payment_id' => $lockedPayment->id,
                        'transaction_id' => isset($payload['transId']) ? (string) $payload['transId'] : null,
                        'result_code' => $resultCode,
                        'source' => 'ipn',
                    ]);

                    return;
                }

                if ($lockedPayment->status === Payment::STATUS_FAILED || $order->status === Order::STATUS_CANCELLED) {
                    $lockedPayment->update([
                        'transaction_id' => isset($payload['transId']) ? (string) $payload['transId'] : null,
                        'result_code' => $resultCode,
                        'status' => Payment::STATUS_NEEDS_REVIEW,
                        'paid_at' => $lockedPayment->paid_at ?? now(),
                        'next_reconciliation_at' => null,
                    ]);

                    logger()->warning('MoMo IPN reported a late successful payment for a failed/cancelled order.', [
                        'order_id' => $order->id,
                        'payment_id' => $lockedPayment->id,
                        'transaction_id' => isset($payload['transId']) ? (string) $payload['transId'] : null,
                        'result_code' => $resultCode,
                        'source' => 'ipn',
                    ]);

                    return;
                }

                $lockedPayment->update([
                    'transaction_id' => isset($payload['transId']) ? (string) $payload['transId'] : null,
                    'result_code' => $resultCode,
                    'status' => Payment::STATUS_SUCCESS,
                    'paid_at' => now(),
                    'next_reconciliation_at' => null,
                ]);

                $order->update([
                    'payment_status' => Order::PAYMENT_PAID,
                    'paid_at' => now(),
                ]);

                return;
            }

            if (! in_array($lockedPayment->status, [
                Payment::STATUS_PENDING,
                Payment::STATUS_PROCESSING,
                Payment::STATUS_NEEDS_REVIEW,
            ], true)) {
                return;
            }

            if ($classification === MomoPaymentService::RESULT_FAILED) {
                $lockedPayment->update([
                    'transaction_id' => isset($payload['transId']) ? (string) $payload['transId'] : null,
                    'result_code' => $resultCode,
                    'status' => Payment::STATUS_FAILED,
                    'paid_at' => null,
                    'next_reconciliation_at' => null,
                ]);

                if ($order->status === Order::STATUS_PENDING && $order->payment_status === Order::PAYMENT_UNPAID) {
                    $hasBlockingPayment = $order->payments()
                        ->whereKeyNot($lockedPayment->id)
                        ->where(function ($query) {
                            $query->whereIn('status', [
                                Payment::STATUS_SUCCESS,
                                Payment::STATUS_PROCESSING,
                                Payment::STATUS_NEEDS_REVIEW,
                            ])->orWhere(function ($q) {
                                $q->whereNotNull('gateway_request_sent_at')
                                    ->whereNull('initiation_rejected_at')
                                    ->whereNull('paid_at')
                                    ->whereNotIn('status', [Payment::STATUS_FAILED, Payment::STATUS_EXPIRED]);
                            });
                        })
                        ->exists();

                    if (! $hasBlockingPayment) {
                        $order->load('details');
                        foreach ($order->details as $detail) {
                            \App\Models\ProductVariant::whereKey($detail->product_variant_id)
                                ->increment('stock', $detail->quantity);
                        }

                        $order->update([
                            'status' => Order::STATUS_CANCELLED,
                            'cancelled_at' => now(),
                        ]);
                    }
                }

                return;
            }

            if ($lockedPayment->status !== Payment::STATUS_NEEDS_REVIEW) {
                $lockedPayment->update([
                    'result_code' => $resultCode,
                    'status' => Payment::STATUS_PROCESSING,
                    'next_reconciliation_at' => $lockedPayment->next_reconciliation_at ?? now()->addSeconds(
                        max(1, (int) config('services.momo.reconciliation_base_delay_seconds', 60))
                    ),
                ]);
            }
        });

        return response()->json(['resultCode' => 0, 'message' => 'Success']);
    }

    public function status(Request $request, Payment $payment): JsonResponse
    {
        $payment->loadMissing('order');
        $this->authorizeOrderAccess($request, $payment->order);

        return response()->json([
            'success' => true,
            'data' => $this->paymentData($payment),
        ]);
    }

    public function history(Request $request, Order $order): JsonResponse
    {
        $this->authorizeOrderAccess($request, $order);

        return response()->json([
            'success' => true,
            'data' => $order->payments()->latest('id')->get()->map(fn (Payment $payment) => $this->paymentData($payment)),
        ]);
    }

    private function authorizeOrderAccess(Request $request, Order $order): void
    {
        $user = $request->user();
        abort_unless(
            in_array($user->role, ['admin', 'staff'], true) || $order->user_id === $user->id,
            403,
            'Bạn không có quyền xem giao dịch này.'
        );
    }

    private function paymentInitializedResponse(Payment $payment): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => 'Payment initialized successfully',
            'data' => $this->paymentData($payment),
        ]);
    }

    private function paymentData(Payment $payment): array
    {
        return [
            'payment_id' => $payment->id,
            'order_id' => $payment->order_id,
            'amount' => $this->momo->amountInVnd((string) $payment->amount),
            'payment_status' => strtoupper($payment->status),
            'order_status' => strtoupper($payment->order?->status ?? Order::STATUS_PENDING),
            'order_payment_status' => strtoupper($payment->order?->payment_status ?? Order::PAYMENT_UNPAID),
            'pay_url' => $payment->pay_url,
            'transaction_id' => $payment->transaction_id,
            'result_code' => $payment->result_code,
            'paid_at' => $payment->paid_at?->toDateTimeString(),
            'created_at' => $payment->created_at?->toDateTimeString(),
        ];
    }

    private function markProcessing(Payment $payment, ?Carbon $nextReconciliationAt): void
    {
        Payment::query()
            ->whereKey($payment->id)
            ->whereNotIn('status', [Payment::STATUS_SUCCESS, Payment::STATUS_EXPIRED, Payment::STATUS_NEEDS_REVIEW])
            ->update([
                'status' => Payment::STATUS_PROCESSING,
                'next_reconciliation_at' => $nextReconciliationAt,
            ]);
    }

    private function ipnFailure(string $message): JsonResponse
    {
        return response()->json(['resultCode' => 1, 'message' => $message], 400);
    }
}
