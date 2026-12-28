<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'role' => ['sometimes', Rule::in(['admin', 'staff', 'customer'])],
            'status' => ['sometimes', Rule::in(['active', 'inactive', 'banned'])],
        ];
    }

    public function messages(): array
    {
        return [
            'role.in' => 'Vai trò không hợp lệ.',
            'status.in' => 'Trạng thái tài khoản không hợp lệ.',
        ];
    }
}

