<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreOrderRequest;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\ProductVariant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $orders = Order::with('details')
            ->where('user_id', $request->user()->id)
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->latest()
            ->paginate(10);

        return response()->json([
            'message' => 'Lấy danh sách đơn hàng thành công.',
            'data' => OrderResource::collection($orders->items()),
            'meta' => [
                'current_page' => $orders->currentPage(),
                'last_page' => $orders->lastPage(),
                'total' => $orders->total(),
            ],
        ]);
    }

    public function show(Request $request, Order $order): JsonResponse
    {
        $user = $request->user();

        if (! in_array($user->role, ['admin', 'staff'], true) && $order->user_id !== $user->id) {
            return response()->json([
                'message' => 'Bạn không có quyền xem đơn hàng này.',
            ], 403);
        }

        $order->load([
            'user:id,name,email,phone',
            'details.product',
            'details.productVariant',
            'details.review',
        ]);

        return response()->json([
            'message' => 'Lấy chi tiết đơn hàng thành công.',
            'data' => new OrderResource($order),
        ]);
    }

    public function store(StoreOrderRequest $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validated();

        $order = DB::transaction(function () use ($user, $validated) {
            $variantIds = collect($validated['items'])->pluck('product_variant_id')->all();

            $variants = ProductVariant::with('product')
                ->whereIn('id', $variantIds)
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $totalAmount = 0;
            $orderDetailsData = [];

            foreach ($validated['items'] as $index => $item) {
                $variant = $variants->get($item['product_variant_id']);

                if (! $variant || ! $variant->product || $variant->product->status !== 'approved') {
                    throw ValidationException::withMessages([
                        "items.{$index}.product_variant_id" => ['Sản phẩm hoặc biến thể hiện không khả dụng.'],
                    ]);
                }

                $quantity = (int) $item['quantity'];

                if ($variant->stock < $quantity) {
                    throw ValidationException::withMessages([
                        "items.{$index}.quantity" => [
                            "Biến thể '{$variant->product->name}' chỉ còn {$variant->stock} sản phẩm trong kho.",
                        ],
                    ]);
                }

                $price = (float) $variant->price;
                $lineTotal = round($price * $quantity, 2);
                $totalAmount += $lineTotal;

                $variant->decrement('stock', $quantity);

                $variantParts = array_filter([
                    $variant->color ? "Màu: {$variant->color}" : null,
                    $variant->size ? "Size: {$variant->size}" : null,
                    $variant->has_eq ? 'Có EQ' : null,
                ]);

                $orderDetailsData[] = [
                    'product_id' => $variant->product_id,
                    'product_variant_id' => $variant->id,
                    'product_name' => $variant->product->name,
                    'variant_info' => implode(' | ', $variantParts) ?: null,
                    'price' => $price,
                    'quantity' => $quantity,
                    'total_price' => $lineTotal,
                ];
            }

            $shippingFee = 0;
            $discountAmount = 0;
            $finalAmount = max(0, round($totalAmount + $shippingFee - $discountAmount, 2));

            $order = Order::create([
                'order_code' => $this->generateOrderCode(),
                'user_id' => $user->id,
                'total_amount' => $totalAmount,
                'shipping_fee_total' => $shippingFee,
                'discount_amount' => $discountAmount,
                'final_amount' => $finalAmount,
                'status' => Order::STATUS_PENDING,
                'payment_method' => Order::PAYMENT_COD,
                'payment_status' => Order::PAYMENT_UNPAID,
                'shipping_address_json' => $validated['shipping_address'],
                'note' => $validated['note'] ?? null,
            ]);

            $order->details()->createMany($orderDetailsData);

            return $order->load('details');
        });

        return response()->json([
            'message' => 'Đặt hàng COD thành công.',
            'data' => new OrderResource($order),
        ], 201);
    }

    public function cancel(Request $request, Order $order): JsonResponse
    {
        if ($order->user_id !== $request->user()->id) {
            return response()->json([
                'message' => 'Bạn không có quyền hủy đơn hàng này.',
            ], 403);
        }

        if ($order->status !== Order::STATUS_PENDING) {
            return response()->json([
                'message' => 'Chỉ có thể hủy đơn hàng đang ở trạng thái chờ xác nhận (pending).',
            ], 422);
        }

        DB::transaction(function () use ($order) {
            $order->load('details');

            foreach ($order->details as $detail) {
                ProductVariant::where('id', $detail->product_variant_id)
                    ->increment('stock', $detail->quantity);
            }

            $order->update([
                'status' => Order::STATUS_CANCELLED,
                'cancelled_at' => now(),
            ]);
        });

        return response()->json([
            'message' => 'Đã hủy đơn hàng và hoàn tồn kho.',
            'data' => new OrderResource($order->fresh('details')),
        ]);
    }

    private function generateOrderCode(): string
    {
        do {
            $code = 'ORD-' . now()->format('Ymd') . '-' . strtoupper(Str::random(6));
        } while (Order::where('order_code', $code)->exists());

        return $code;
    }

    
}