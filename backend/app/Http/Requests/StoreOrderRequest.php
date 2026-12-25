<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'shipping_address' => ['required', 'array'],
            'shipping_address.receiver_name' => ['required', 'string', 'max:255'],
            'shipping_address.receiver_phone' => ['required', 'string', 'max:20'],
            'shipping_address.address' => ['required', 'string', 'max:500'],
            'shipping_address.ward' => ['nullable', 'string', 'max:100'],
            'shipping_address.district' => ['nullable', 'string', 'max:100'],
            'shipping_address.province' => ['nullable', 'string', 'max:100'],

            'note' => ['nullable', 'string', 'max:1000'],
            'payment_method' => ['sometimes', 'in:cod,momo'],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.product_variant_id' => ['required', 'integer', 'distinct', 'exists:product_variants,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function messages(): array
    {
        return [
            'shipping_address.required' => 'Vui lòng nhập thông tin giao hàng.',
            'shipping_address.receiver_name.required' => 'Vui lòng nhập tên người nhận.',
            'shipping_address.receiver_phone.required' => 'Vui lòng nhập số điện thoại người nhận.',
            'shipping_address.address.required' => 'Vui lòng nhập địa chỉ giao hàng.',
            'items.required' => 'Đơn hàng phải có ít nhất 1 sản phẩm.',
            'items.*.product_variant_id.distinct' => 'Không được trùng biến thể sản phẩm trong danh sách đặt.',
            'items.*.product_variant_id.exists' => 'Biến thể sản phẩm không tồn tại.',
            'items.*.quantity.min' => 'Số lượng đặt tối thiểu là 1.',
        ];
    }
}
