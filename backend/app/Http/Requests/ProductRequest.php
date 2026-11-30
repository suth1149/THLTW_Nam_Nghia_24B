<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('name') && !$this->has('slug')) {
            $this->merge([
                'slug' => Str::slug($this->name),
            ]);
        }
    }

    public function rules(): array
    {
        $productId = $this->route('id');

        return [
            'shop_id'     => 'required|integer|exists:shops,id',
            'category_id' => 'required|integer|exists:categories,id',
            'brand_id'    => 'required|integer|exists:brands,id',
            'name'        => 'required|string|max:255',
            'slug'        => [
                'required',
                'string',
                'max:255',
                Rule::unique('products', 'slug')->ignore($productId),
            ],
            'description' => 'nullable|string',
            'thumbnail'   => 'nullable|string',
            'status'      => 'sometimes|in:approved,pending,draft,rejected',
        ];
    }

    public function messages(): array
    {
        return [
            'shop_id.required'     => 'Vui lòng chọn gian hàng (Shop).',
            'shop_id.integer'      => 'Mã gian hàng phải là số nguyên.',
            'shop_id.exists'       => 'Gian hàng được chọn không tồn tại trong hệ thống.',

            'category_id.required' => 'Vui lòng chọn danh mục sản phẩm.',
            'category_id.integer'  => 'Mã danh mục phải là số nguyên.',
            'category_id.exists'   => 'Danh mục sản phẩm không tồn tại.',

            'brand_id.required'    => 'Vui lòng chọn thương hiệu.',
            'brand_id.integer'     => 'Mã thương hiệu phải là số nguyên.',
            'brand_id.exists'      => 'Thương hiệu được chọn không tồn tại.',

            'name.required'        => 'Tên sản phẩm không được để trống.',
            'name.string'          => 'Tên sản phẩm phải là chuỗi ký tự.',
            'name.max'             => 'Tên sản phẩm không được vượt quá 255 ký tự.',

            'slug.required'        => 'Đường dẫn (Slug) không được để trống.',
            'slug.unique'          => 'Tên hoặc đường dẫn sản phẩm này đã tồn tại.',

            'description.string'   => 'Mô tả sản phẩm phải là dạng văn bản.',
            'thumbnail.string'     => 'Đường dẫn ảnh đại diện phải là chuỗi ký tự.',
            
            'status.in'            => 'Trạng thái sản phẩm phải thuộc một trong các giá trị: approved, pending, draft, rejected.',
        ];
    }
}