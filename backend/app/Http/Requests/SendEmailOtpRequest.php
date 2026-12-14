<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SendEmailOtpRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $user = $this->user();

        return [
            'current_password' => ['required', 'current_password'],
            'new_email' => [
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($user?->id),
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'current_password.required' => 'Vui lòng nhập mật khẩu hiện tại.',
            'current_password.current_password' => 'Mật khẩu hiện tại không chính xác.',
            'new_email.required' => 'Vui lòng nhập email mới.',
            'new_email.string' => 'Email mới phải là chuỗi.',
            'new_email.email' => 'Email mới không đúng định dạng.',
            'new_email.max' => 'Email mới tối đa 255 ký tự.',
            'new_email.unique' => 'Email mới này đã được sử dụng.',
        ];
    }
}