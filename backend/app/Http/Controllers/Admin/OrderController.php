<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateOrderStatusRequest;
use App\Http\Resources\AdminOrderResource;
use App\Models\Order;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    private const ALLOWED_TRANSITIONS = [
        Order::STATUS_PENDING => [Order::STATUS_CONFIRMED, Order::STATUS_CANCELLED],
        Order::STATUS_CONFIRMED => [Order::STATUS_SHIPPING, Order::STATUS_CANCELLED],
        Order::STATUS_SHIPPING => [Order::STATUS_COMPLETED],
        Order::STATUS_COMPLETED => [],
        Order::STATUS_CANCELLED => [],
    ];

    public function index(Request $request)
    {
        $query = Order::query()
            ->with('user')
            ->withCount('details')
            ->latest('id');

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('order_code', 'like', "%{$search}%")
                    ->orWhereHas('user', function ($uq) use ($search) {
                        $uq->where('name', 'like', "%{$search}%")
                            ->orWhere('email', 'like', "%{$search}%");
                    });
            });
        }

        if ($status = trim((string) $request->query('status', ''))) {
            $query->where('status', $status);
        }

        return AdminOrderResource::collection($query->paginate(12));
    }

    public function show(int $id): AdminOrderResource|JsonResponse
    {
        $order = Order::query()
            ->with(['user', 'details.productVariant'])
            ->withCount('details')
            ->find($id);

        if (! $order) {
            return response()->json(['message' => 'Không tìm thấy đơn hàng.'], 404);
        }

        return new AdminOrderResource($order);
    }

    public function updateStatus(UpdateOrderStatusRequest $request, int $id): AdminOrderResource|JsonResponse
    {
        $order = Order::query()
            ->with(['user', 'details.productVariant'])
            ->withCount('details')
            ->find($id);

        if (! $order) {
            return response()->json(['message' => 'Không tìm thấy đơn hàng.'], 404);
        }

        $nextStatus = $request->validated('status');
        $allowed = self::ALLOWED_TRANSITIONS[$order->status] ?? [];

        if (! in_array($nextStatus, $allowed, true)) {
            return response()->json([
                'message' => "Không thể chuyển trạng thái từ '{$order->status}' sang '{$nextStatus}'.",
            ], 409);
        }

        $order->status = $nextStatus;
        if ($nextStatus === Order::STATUS_CANCELLED && ! $order->cancelled_at) {
            $order->cancelled_at = now();
        }
        $order->save();

        return new AdminOrderResource($order);
    }
}

