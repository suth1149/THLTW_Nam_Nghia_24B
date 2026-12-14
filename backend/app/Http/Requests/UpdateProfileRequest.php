<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $user = $this->user();

        return [
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'phone' => [
                'sometimes',
                'nullable',
                'string',
                'max:20',
                Rule::unique('users', 'phone')->ignore($user?->id),
            ],
            'avatar' => ['sometimes', 'nullable', 'string', 'max:255'],

            'email' => ['prohibited'],
            'password' => ['prohibited'],
            'password_confirmation' => ['prohibited'],
            'current_password' => ['prohibited'],
            'role' => ['prohibited'],
            'status' => ['prohibited'],
            'email_verified_at' => ['prohibited'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Họ tên không được để trống.',
            'name.string' => 'Họ tên phải là chuỗi.',
            'name.max' => 'Họ tên tối đa 255 ký tự.',

            'phone.string' => 'Số điện thoại phải là chuỗi.',
            'phone.max' => 'Số điện thoại tối đa 20 ký tự.',
            'phone.unique' => 'Số điện thoại này đã được sử dụng.',

            'avatar.string' => 'Đường dẫn ảnh đại diện phải là chuỗi.',
            'avatar.max' => 'Đường dẫn ảnh đại diện tối đa 255 ký tự.',

            'email.prohibited' => 'Vui lòng dùng luồng đổi email có xác thực OTP.',
            'password.prohibited' => 'Vui lòng dùng luồng đổi mật khẩu có xác thực OTP.',
            'password_confirmation.prohibited' => 'Vui lòng dùng luồng đổi mật khẩu có xác thực OTP.',
            'current_password.prohibited' => 'Không gửi mật khẩu tại endpoint cập nhật thông tin cơ bản.',
            'role.prohibited' => 'Không được phép thay đổi vai trò.',
            'status.prohibited' => 'Không được phép thay đổi trạng thái.',
            'email_verified_at.prohibited' => 'Không được phép thay đổi trạng thái xác minh email.',
        ];
    }
}