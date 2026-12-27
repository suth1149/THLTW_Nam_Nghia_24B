<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateUserRequest;
use App\Http\Resources\AdminUserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserController extends Controller
{
    public function index(Request $request)
    {
        $query = User::query()
            ->withCount('orders')
            ->latest('id');

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        if ($role = trim((string) $request->query('role', ''))) {
            $query->where('role', $role);
        }

        if ($status = trim((string) $request->query('status', ''))) {
            $query->where('status', $status);
        }

        return AdminUserResource::collection($query->paginate(12));
    }

    public function show(int $id): AdminUserResource|JsonResponse
    {
        $user = User::query()->withCount('orders')->find($id);

        if (! $user) {
            return response()->json(['message' => 'Không tìm thấy người dùng.'], 404);
        }

        return new AdminUserResource($user);
    }

    public function update(UpdateUserRequest $request, int $id): AdminUserResource|JsonResponse
    {
        $target = User::query()->withCount('orders')->find($id);

        if (! $target) {
            return response()->json(['message' => 'Không tìm thấy người dùng.'], 404);
        }

        $actor = $request->user();
        $data = $request->validated();

        if ($actor && $actor->id === $target->id) {
            return response()->json([
                'message' => 'Không thể tự thay đổi vai trò hoặc trạng thái của chính mình.',
            ], 409);
        }

        $newRole = $data['role'] ?? $target->role;
        $newStatus = $data['status'] ?? $target->status;

        $isDemotingOrLockingAdmin =
            $target->role === 'admin' &&
            ($newRole !== 'admin' || $newStatus !== 'active');

        if ($isDemotingOrLockingAdmin) {
            $activeAdminCount = User::query()
                ->where('role', 'admin')
                ->where('status', 'active')
                ->count();

            if ($activeAdminCount <= 1) {
                return response()->json([
                    'message' => 'Không thể hạ quyền hoặc khóa quản trị viên cuối cùng.',
                ], 409);
            }
        }

        $target->fill($data);
        $target->save();

        return new AdminUserResource($target);
    }
}

