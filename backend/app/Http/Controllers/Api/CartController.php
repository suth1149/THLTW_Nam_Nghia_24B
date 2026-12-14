<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreCartItemRequest;
use App\Http\Requests\UpdateCartItemRequest;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\ProductVariant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CartController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $cart = $this->getOrCreateCart($request->user()->id);

        return response()->json([
            'message' => 'Lấy giỏ hàng thành công',
            'data'    => $this->formatCartResponse($cart),
        ]);
    }

    public function store(StoreCartItemRequest $request): JsonResponse
    {
        $userId    = $request->user()->id;
        $variantId = (int) $request->validated('product_variant_id');
        $addQty    = (int) ($request->validated('quantity') ?? 1);

        $variant = ProductVariant::with('product')->findOrFail($variantId);

        if ($variant->stock <= 0) {
            return response()->json([
                'message' => 'Biến thể sản phẩm đã hết hàng',
            ], 422);
        }

        if ($addQty > $variant->stock) {
            return response()->json([
                'message' => "Số lượng vượt quá tồn kho (còn {$variant->stock} sản phẩm)",
            ], 422);
        }

        $cart = DB::transaction(function () use ($userId, $variant, $addQty) {
            $cart = $this->getOrCreateCart($userId);

            $existingItem = $cart->items()
                ->where('product_variant_id', $variant->id)
                ->lockForUpdate()
                ->first();

            if ($existingItem) {
                $newQty = $existingItem->quantity + $addQty;

                if ($newQty > $variant->stock) {
                    abort(response()->json([
                        'message' => "Tổng số lượng trong giỏ vượt quá tồn kho (còn {$variant->stock} sản phẩm)",
                    ], 422));
                }

                $existingItem->update(['quantity' => $newQty]);
            } else {
                $cart->items()->create([
                    'product_id'         => $variant->product_id,
                    'product_variant_id' => $variant->id,
                    'quantity'           => $addQty,
                ]);
            }

            return $cart;
        });

        return response()->json([
            'message' => 'Thêm vào giỏ hàng thành công',
            'data'    => $this->formatCartResponse($cart),
        ], 201);
    }

    public function update(UpdateCartItemRequest $request, CartItem $cartItem): JsonResponse
    {
        $cart = $this->getOrCreateCart($request->user()->id);

        if ($cartItem->cart_id !== $cart->id) {
            return response()->json([
                'message' => 'Bạn không có quyền chỉnh sửa mục này',
            ], 403);
        }

        $cartItem->load('variant');
        $newQty = (int) $request->validated('quantity');

        if ($cartItem->variant && $newQty > $cartItem->variant->stock) {
            return response()->json([
                'message' => "Số lượng vượt quá tồn kho (còn {$cartItem->variant->stock} sản phẩm)",
            ], 422);
        }

        $cartItem->update(['quantity' => $newQty]);

        return response()->json([
            'message' => 'Cập nhật số lượng thành công',
            'data'    => $this->formatCartResponse($cart),
        ]);
    }

    public function destroy(Request $request, CartItem $cartItem): JsonResponse
    {
        $cart = $this->getOrCreateCart($request->user()->id);

        if ($cartItem->cart_id !== $cart->id) {
            return response()->json([
                'message' => 'Bạn không có quyền xóa mục này',
            ], 403);
        }

        $cartItem->delete();

        return response()->json([
            'message' => 'Đã xóa sản phẩm khỏi giỏ hàng',
            'data'    => $this->formatCartResponse($cart),
        ]);
    }

    public function clear(Request $request): JsonResponse
    {
        $cart = $this->getOrCreateCart($request->user()->id);
        $cart->items()->delete();

        return response()->json([
            'message' => 'Đã xóa toàn bộ giỏ hàng',
            'data'    => $this->formatCartResponse($cart),
        ]);
    }

    private function getOrCreateCart(int $userId): Cart
    {
        return Cart::firstOrCreate(['user_id' => $userId]);
    }

    private function formatCartResponse(Cart $cart): array
    {
        $cart->load(['items.product', 'items.variant']);

        $totalQuantity = 0;
        $subtotal      = 0;

        $items = $cart->items->map(function (CartItem $item) use (&$totalQuantity, &$subtotal) {
            $unitPrice = $item->variant ? (float) $item->variant->price : 0;
            $lineTotal = $unitPrice * $item->quantity;

            $totalQuantity += $item->quantity;
            $subtotal      += $lineTotal;

            return [
                'id'                 => $item->id,
                'product_id'         => $item->product_id,
                'product_variant_id' => $item->product_variant_id,
                'quantity'           => $item->quantity,
                'unit_price'         => $unitPrice,
                'line_total'         => $lineTotal,
                'product'            => $item->product,
                'variant'            => $item->variant,
            ];
        });

        return [
            'id'             => $cart->id,
            'user_id'        => $cart->user_id,
            'total_quantity' => $totalQuantity,
            'subtotal'       => $subtotal,
            'items'          => $items,
        ];
    }
}