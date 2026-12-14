<?php

namespace App\Http\Controllers\Api;

use App\Http\Requests\SendEmailOtpRequest;
use App\Http\Requests\SendPasswordOtpRequest;
use App\Mail\OtpVerificationMail;
use App\Models\OtpVerification;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use App\Http\Requests\UpdateProfileRequest;
use App\Http\Controllers\Controller;
use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    // POST /api/register
    public function register(RegisterRequest $request): JsonResponse
    {
        $data = $request->validated();

        $user = User::create([
            'name'     => $data['name'],
            'email'    => $data['email'],
            'phone'    => $data['phone'] ?? null,
            'password' => $data['password'], // Model User đã có cast 'hashed' nên tự động băm
            'role'     => 'customer',
            'status'   => 'active',
        ]);

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message'      => 'Đăng ký tài khoản thành công.',
            'user'         => new UserResource($user),
            'access_token' => $token,
            'token_type'   => 'Bearer',
        ], 201);
    }

    // POST /api/login
    public function login(LoginRequest $request): JsonResponse
    {
        $credentials = $request->validated();

        $user = User::where('email', $credentials['email'])->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            return response()->json([
                'message' => 'Email hoặc mật khẩu không chính xác.',
            ], 401);
        }

        if ($user->status !== 'active') {
            return response()->json([
                'message' => 'Tài khoản của bạn đã bị khóa hoặc chưa kích hoạt.',
            ], 403);
        }

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message'      => 'Đăng nhập thành công.',
            'user'         => new UserResource($user),
            'access_token' => $token,
            'token_type'   => 'Bearer',
        ], 200);
    }
    // GET /api/me
    public function me(Request $request): UserResource
    {
        return new UserResource($request->user());
    }
    // PUT /api/me
    public function updateProfile(UpdateProfileRequest $request): JsonResponse
    {
        $user = $request->user();
        $user->update($request->validated());

        return response()->json([
            'message' => 'Cập nhật thông tin cơ bản thành công.',
            'user' => new UserResource($user->fresh()),
        ], 200);
    }

    // POST /api/logout
    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'message' => 'Đăng xuất thành công.',
        ], 200);
    }

    public function sendPasswordOtp(SendPasswordOtpRequest $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validated();
        $otp = (string) random_int(100000, 999999);
        $expiresInMinutes = 5;

        OtpVerification::where('user_id', $user->id)
            ->where('type', 'change_password')
            ->whereNull('used_at')
            ->delete();

        OtpVerification::create([
            'user_id' => $user->id,
            'type' => 'change_password',
            'target' => $user->email,
            'code_hash' => Hash::make($otp),
            'payload' => encrypt($validated['password']),
            'expires_at' => now()->addMinutes($expiresInMinutes),
        ]);

        Mail::to($user->email)->send(
            new OtpVerificationMail($otp, 'đổi mật khẩu', $expiresInMinutes)
        );

        return response()->json([
            'message' => 'Đã gửi mã OTP xác nhận đổi mật khẩu tới email hiện tại của bạn.',
        ], 200);
    }

    public function verifyPasswordOtp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'otp' => ['required', 'digits:6'],
        ], [
            'otp.required' => 'Vui lòng nhập mã OTP.',
            'otp.digits' => 'Mã OTP phải gồm 6 chữ số.',
        ]);

        $user = $request->user();

        $record = OtpVerification::where('user_id', $user->id)
            ->where('type', 'change_password')
            ->whereNull('used_at')
            ->latest('id')
            ->first();

        if (
            ! $record
            || now()->greaterThan($record->expires_at)
            || ! Hash::check($validated['otp'], $record->code_hash)
        ) {
            return response()->json([
                'message' => 'Mã OTP không hợp lệ hoặc đã hết hạn.',
            ], 422);
        }

        $newPassword = decrypt($record->payload);

        $user->update([
            'password' => $newPassword,
        ]);

        $record->update([
            'used_at' => now(),
        ]);

        return response()->json([
            'message' => 'Đổi mật khẩu thành công.',
            'user' => new UserResource($user->fresh()),
        ], 200);
    }

    public function sendEmailOtp(SendEmailOtpRequest $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validated();
        $newEmail = strtolower(trim($validated['new_email']));
        $otp = (string) random_int(100000, 999999);
        $expiresInMinutes = 5;

        OtpVerification::where('user_id', $user->id)
            ->where('type', 'change_email')
            ->whereNull('used_at')
            ->delete();

        OtpVerification::create([
            'user_id' => $user->id,
            'type' => 'change_email',
            'target' => $newEmail,
            'code_hash' => Hash::make($otp),
            'payload' => null,
            'expires_at' => now()->addMinutes($expiresInMinutes),
        ]);

        Mail::to($newEmail)->send(
            new OtpVerificationMail($otp, 'đổi địa chỉ email', $expiresInMinutes)
        );

        return response()->json([
            'message' => 'Đã gửi mã OTP xác nhận tới địa chỉ email mới.',
        ], 200);
    }

    public function verifyEmailOtp(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'new_email' => [
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
            'otp' => ['required', 'digits:6'],
        ], [
            'new_email.required' => 'Vui lòng nhập email mới.',
            'new_email.email' => 'Email mới không đúng định dạng.',
            'new_email.unique' => 'Email mới này đã được sử dụng.',
            'otp.required' => 'Vui lòng nhập mã OTP.',
            'otp.digits' => 'Mã OTP phải gồm 6 chữ số.',
        ]);

        $newEmail = strtolower(trim($validated['new_email']));

        $record = OtpVerification::where('user_id', $user->id)
            ->where('type', 'change_email')
            ->where('target', $newEmail)
            ->whereNull('used_at')
            ->latest('id')
            ->first();

        if (
            ! $record
            || now()->greaterThan($record->expires_at)
            || ! Hash::check($validated['otp'], $record->code_hash)
        ) {
            return response()->json([
                'message' => 'Mã OTP không hợp lệ hoặc đã hết hạn.',
            ], 422);
        }

        $user->update([
            'email' => $newEmail,
            'email_verified_at' => null,
        ]);

        $record->update([
            'used_at' => now(),
        ]);

        return response()->json([
            'message' => 'Đổi email thành công.',
            'user' => new UserResource($user->fresh()),
        ], 200);
    }
}