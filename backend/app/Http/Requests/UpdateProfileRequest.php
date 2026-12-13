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
        return [
            'name'   => ['required', 'string', 'max:255'],
            'phone'  => ['nullable', 'string', 'max:10', Rule::unique('users', 'phone')->ignore($this->user()->id)],
            'avatar' => ['nullable', 'string', 'max:255'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Họ tên không được để trống.',
            'name.max'      => 'Họ tên tối đa 255 ký tự.',
            'phone.unique'  => 'Số điện thoại này đã được sử dụng.',
            'phone.max'     => 'Số điện thoại tối đa 10 ký tự.',
            'avatar.max'    => 'Đường dẫn ảnh đại diện tối đa 255 ký tự.',
        ];
    }
}