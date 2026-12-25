<?php

namespace App\Console\Commands;

use App\Models\Order;
use App\Models\Payment;
use App\Models\ProductVariant;
use App\Services\MomoPaymentService;
use Illuminate\Console\Command;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\DB;

class ReconcileMomoPayments extends Command
{
    protected $signature = 'momo:reconcile-payments {--limit=100}';

    protected $description = 'Reconcile expired or uncertain MoMo payments and release only safe inventory holds';

    public function handle(MomoPaymentService $momo): int
    {
        $this->backfillLegacyDeadlines();
        $this->expireOrdersWithoutUncertainPayments();

        if (! $momo->isQueryConfigured()) {
            $this->warn('MoMo query is not configured; uncertain payments remain PROCESSING and inventory stays reserved.');

            return self::SUCCESS;
        }

        $limit = max(1, min(500, (int) $this->option('limit')));
        $payments = Payment::query()
            ->where('provider', 'momo')
            ->whereNotNull('gateway_request_sent_at')
            ->whereNull('initiation_rejected_at')
            ->whereNull('paid_at')
            ->whereNotIn('status', [Payment::STATUS_SUCCESS, Payment::STATUS_EXPIRED])
            ->whereNotNull('next_reconciliation_at')
            ->where('next_reconciliation_at', '<=', now())
            ->whereHas('order', fn ($query) => $query
                ->where('payment_method', Order::PAYMENT_MOMO)
                ->where('payment_status', Order::PAYMENT_UNPAID))
            ->orderBy('next_reconciliation_at')
            ->limit($limit)
            ->get();

        foreach ($payments as $payment) {
            $this->reconcile($payment, $momo);
        }

        $this->info("Checked {$payments->count()} MoMo payment(s).");

        return self::SUCCESS;
    }

    private function backfillLegacyDeadlines(): void
    {
        $paymentWindow = max(1, (int) config('services.momo.payment_window_minutes', 15));
        Payment::query()
            ->where('provider', 'momo')
            ->whereNull('gateway_request_sent_at')
            ->whereNull('initiation_rejected_at')
            ->whereNotNull('pay_url')
            ->orderBy('id')
            ->chunkById(100, function ($payments) use ($paymentWindow) {
                foreach ($payments as $payment) {
                    $expiresAt = $payment->expires_at
                        ?? $payment->created_at->copy()->addMinutes($paymentWindow);
                    $payment->update([
                        'gateway_request_sent_at' => $payment->created_at,
                        'gateway_accepted_at' => $payment->created_at,
                        'expires_at' => $expiresAt,
                        'next_reconciliation_at' => $payment->next_reconciliation_at
                            ?? ($expiresAt->isPast() ? now() : $expiresAt),
                    ]);
                }
            });

        Payment::query()
            ->where('provider', 'momo')
            ->whereNull('gateway_request_sent_at')
            ->whereNull('initiation_rejected_at')
            ->whereIn('status', [Payment::STATUS_PENDING, Payment::STATUS_PROCESSING, Payment::STATUS_FAILED])
            ->orderBy('id')
            ->chunkById(100, function ($payments) use ($paymentWindow) {
                foreach ($payments as $payment) {
                    $expiresAt = $payment->expires_at
                        ?? $payment->created_at->copy()->addMinutes($paymentWindow);
                    $payment->update([
                        'gateway_request_sent_at' => $payment->created_at,
                        'expires_at' => $expiresAt,
                        'next_reconciliation_at' => $payment->next_reconciliation_at
                            ?? ($expiresAt->isPast() ? now() : $expiresAt),
                    ]);
                }
            });

        $stockHoldMinutes = max(1, (int) config('services.momo.stock_hold_minutes', 30));
        Order::query()
            ->where('payment_method', Order::PAYMENT_MOMO)
            ->whereNull('stock_reserved_until')
            ->orderBy('id')
            ->chunkById(100, function ($orders) use ($stockHoldMinutes) {
                foreach ($orders as $order) {
                    $order->update([
                        'stock_reserved_until' => $order->created_at->copy()->addMinutes($stockHoldMinutes),
                    ]);
                }
            });
    }

    private function expireOrdersWithoutUncertainPayments(): void
    {
        Order::query()
            ->where('payment_method', Order::PAYMENT_MOMO)
            ->where('status', Order::STATUS_PENDING)
            ->where('payment_status', Order::PAYMENT_UNPAID)
            ->whereNotNull('stock_reserved_until')
            ->where('stock_reserved_until', '<=', now())
            ->orderBy('id')
            ->limit(500)
            ->pluck('id')
            ->each(function (int $orderId) {
                DB::transaction(function () use ($orderId) {
                    $order = Order::query()->whereKey($orderId)->lockForUpdate()->first();
                    if (! $order
                        || $order->status !== Order::STATUS_PENDING
                        || $order->payment_status !== Order::PAYMENT_UNPAID
                        || ! $order->stock_reserved_until?->isPast()) {
                        return;
                    }

                    $hasSuccessfulPayment = $order->payments()
                        ->where('status', Payment::STATUS_SUCCESS)
                        ->exists();
                    $hasUncertainPayment = $order->payments()
                        ->whereNotNull('gateway_request_sent_at')
                        ->whereNull('initiation_rejected_at')
                        ->whereNull('paid_at')
                        ->whereNotIn('status', [Payment::STATUS_SUCCESS, Payment::STATUS_EXPIRED])
                        ->exists();

                    if ($hasSuccessfulPayment || $hasUncertainPayment) {
                        return;
                    }

                    $order->load('details');
                    foreach ($order->details as $detail) {
                        ProductVariant::whereKey($detail->product_variant_id)
                            ->increment('stock', $detail->quantity);
                    }

                    $order->payments()
                        ->whereNull('gateway_request_sent_at')
                        ->where('status', Payment::STATUS_PENDING)
                        ->update(['status' => Payment::STATUS_EXPIRED]);

                    $order->update([
                        'status' => Order::STATUS_CANCELLED,
                        'cancelled_at' => now(),
                    ]);
                });
            });
    }

    private function reconcile(Payment $payment, MomoPaymentService $momo): void
    {
        try {
            $query = $momo->queryPayment($payment);
        } catch (ConnectionException) {
            $this->scheduleNextAttempt($payment);
            $this->warn("Payment {$payment->id}: MoMo query timed out; keeping payment and stock reservation.");

            return;
        }

        $payload = $query['response']->json();
        $resultCode = is_array($payload)
            ? filter_var($payload['resultCode'] ?? null, FILTER_VALIDATE_INT)
            : false;
        $isValidResponse = is_array($payload)
            && $resultCode !== false
            && $momo->hasValidQuerySignature($payload)
            && $momo->matchesQueryResponse($payload, $payment, $query['request_id']);

        if (! $isValidResponse) {
            $this->scheduleNextAttempt($payment);
            $this->warn("Payment {$payment->id}: unverified MoMo query response; keeping payment and stock reservation.");

            return;
        }

        $classification = $momo->classifyResultCode((int) $resultCode);

        if ($classification === MomoPaymentService::RESULT_SUCCESS
            && isset($payload['transId'])
            && ctype_digit((string) $payload['transId'])
            && (string) $payload['transId'] !== '0') {
            $this->recordSuccessfulQuery($payment, $payload, (int) $resultCode);

            return;
        }

        if ($classification === MomoPaymentService::RESULT_FAILED) {
            $this->recordFinalFailureAndReleaseStock($payment, (int) $resultCode);
            $this->warn("Payment {$payment->id}: MoMo reports final failure ({$resultCode}); marked FAILED and released stock if safe.");

            return;
        }

        $this->scheduleNextAttempt($payment, (int) $resultCode);
        $this->warn("Payment {$payment->id}: MoMo reports unresolved/unknown result ({$resultCode}); keeping payment and stock reservation.");
    }

    private function recordSuccessfulQuery(Payment $payment, array $payload, int $resultCode = 0): void
    {
        DB::transaction(function () use ($payment, $payload, $resultCode) {
            $order = Order::query()->whereKey($payment->order_id)->lockForUpdate()->firstOrFail();
            $lockedPayment = Payment::query()->whereKey($payment->id)->lockForUpdate()->firstOrFail();

            if (in_array($lockedPayment->status, [Payment::STATUS_SUCCESS, Payment::STATUS_EXPIRED], true)) {
                return;
            }

            $hasOtherSuccessfulPayment = $order->payments()
                ->whereKeyNot($lockedPayment->id)
                ->where('status', Payment::STATUS_SUCCESS)
                ->exists();

            if ($order->payment_status === Order::PAYMENT_PAID || $hasOtherSuccessfulPayment) {
                $lockedPayment->update([
                    'transaction_id' => (string) $payload['transId'],
                    'result_code' => $resultCode,
                    'status' => Payment::STATUS_NEEDS_REVIEW,
                    'paid_at' => $lockedPayment->paid_at ?? now(),
                    'last_reconciled_at' => now(),
                    'next_reconciliation_at' => null,
                    'reconciliation_attempts' => $lockedPayment->reconciliation_attempts + 1,
                    'last_reconciliation_code' => $resultCode,
                ]);

                logger()->warning('MoMo reconciliation found a late successful payment for an already-paid order.', [
                    'order_id' => $order->id,
                    'payment_id' => $lockedPayment->id,
                    'transaction_id' => (string) $payload['transId'],
                    'result_code' => $resultCode,
                    'source' => 'reconciliation',
                ]);

                return;
            }

            $lockedPayment->update([
                'transaction_id' => (string) $payload['transId'],
                'result_code' => $resultCode,
                'status' => Payment::STATUS_SUCCESS,
                'paid_at' => now(),
                'last_reconciled_at' => now(),
                'next_reconciliation_at' => null,
                'reconciliation_attempts' => $lockedPayment->reconciliation_attempts + 1,
                'last_reconciliation_code' => $resultCode,
            ]);

            $order->update([
                'payment_status' => Order::PAYMENT_PAID,
                'paid_at' => now(),
            ]);
        });
    }

    private function recordFinalFailureAndReleaseStock(Payment $payment, int $resultCode): void
    {
        DB::transaction(function () use ($payment, $resultCode) {
            $order = Order::query()->whereKey($payment->order_id)->lockForUpdate()->firstOrFail();
            $lockedPayment = Payment::query()->whereKey($payment->id)->lockForUpdate()->firstOrFail();

            if (in_array($lockedPayment->status, [Payment::STATUS_SUCCESS, Payment::STATUS_EXPIRED], true)) {
                return;
            }

            $lockedPayment->update([
                'result_code' => $resultCode,
                'status' => Payment::STATUS_FAILED,
                'last_reconciled_at' => now(),
                'next_reconciliation_at' => null,
                'last_reconciliation_code' => $resultCode,
                'reconciliation_attempts' => $lockedPayment->reconciliation_attempts + 1,
            ]);

            if ($order->status !== Order::STATUS_PENDING || $order->payment_status !== Order::PAYMENT_UNPAID) {
                return;
            }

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

            if ($hasBlockingPayment) {
                return;
            }

            $order->load('details');
            foreach ($order->details as $detail) {
                ProductVariant::whereKey($detail->product_variant_id)
                    ->increment('stock', $detail->quantity);
            }

            $order->update([
                'status' => Order::STATUS_CANCELLED,
                'cancelled_at' => now(),
            ]);
        });
    }

    private function scheduleNextAttempt(Payment $payment, ?int $resultCode = null): void
    {
        DB::transaction(function () use ($payment, $resultCode) {
            $lockedPayment = Payment::query()->whereKey($payment->id)->lockForUpdate()->firstOrFail();
            if (in_array($lockedPayment->status, [Payment::STATUS_SUCCESS, Payment::STATUS_EXPIRED, Payment::STATUS_NEEDS_REVIEW], true)) {
                return;
            }

            $attempts = $lockedPayment->reconciliation_attempts + 1;
            $maxAttempts = max(1, (int) config('services.momo.reconciliation_max_attempts', 12));
            $maxAgeHours = max(1, (int) config('services.momo.reconciliation_max_age_hours', 24));
            $startedAt = $lockedPayment->gateway_request_sent_at ?? $lockedPayment->created_at;
            $exceededAge = $startedAt !== null && $startedAt->copy()->addHours($maxAgeHours)->lte(now());

            if ($attempts >= $maxAttempts || $exceededAge) {
                $lockedPayment->update([
                    'status' => Payment::STATUS_NEEDS_REVIEW,
                    'last_reconciled_at' => now(),
                    'next_reconciliation_at' => null,
                    'last_reconciliation_code' => $resultCode,
                    'reconciliation_attempts' => $attempts,
                ]);

                logger()->warning('MoMo payment exceeded reconciliation limits and requires manual review.', [
                    'order_id' => $lockedPayment->order_id,
                    'payment_id' => $lockedPayment->id,
                    'gateway_order_id' => $lockedPayment->gateway_order_id,
                    'reconciliation_attempts' => $attempts,
                    'last_reconciliation_code' => $resultCode,
                    'exceeded_age' => $exceededAge,
                ]);

                return;
            }

            $baseDelay = max(1, (int) config('services.momo.reconciliation_base_delay_seconds', 60));
            $maxDelay = max($baseDelay, (int) config('services.momo.reconciliation_max_delay_seconds', 900));
            $delay = min($maxDelay, $baseDelay * (2 ** min($attempts - 1, 20)));

            $lockedPayment->update([
                'status' => Payment::STATUS_PROCESSING,
                'last_reconciled_at' => now(),
                'next_reconciliation_at' => now()->addSeconds($delay),
                'last_reconciliation_code' => $resultCode,
                'reconciliation_attempts' => $attempts,
            ]);
        });
    }
}
