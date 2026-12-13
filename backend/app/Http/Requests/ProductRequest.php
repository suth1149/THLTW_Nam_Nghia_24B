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
        $id = $this->route('id') ?? $this->route('product');

        $source = $this->filled('slug')
            ? $this->input('slug')
            : (! $id ? $this->input('name') : null);

        if (is_string($source) && $source !== '') {
            $this->merge(['slug' => Str::slug($source)]);
        }
    }

    public function rules(): array
    {
        $productId = $this->route('id') ?? $this->route('product');
        $isUpdate  = in_array($this->method(), ['PUT', 'PATCH'], true);

        $reqRule = $isUpdate ? 'sometimes' : 'required';

        return [
            'category_id'     => [$reqRule, 'integer', 'exists:categories,id'],
            'brand_id'        => [
                'nullable',
                'integer',
                Rule::exists('brands', 'id')->whereNull('deleted_at'),
            ],
            'name'            => [$reqRule, 'string', 'max:255'],
            'slug'            => [
                'required',
                'string',
                'max:255',
                Rule::unique('products', 'slug')->ignore($productId),
            ],
            'description'     => ['nullable', 'string'],
            'specifications'  => ['nullable', 'string'],
            'thumbnail'       => ['nullable', 'string', 'max:255'],
            'warranty_months' => ['nullable', 'integer', 'min:0'],
            'is_featured'     => ['nullable', 'boolean'],
            'status'          => ['sometimes', Rule::in(['approved', 'pending', 'draft', 'rejected'])],
        ];
    }

    public function messages(): array
    {
        return [
            'category_id.required' => 'Vui lòng chọn danh mục sản phẩm.',
            'category_id.exists'   => 'Danh mục sản phẩm không tồn tại.',
            'brand_id.exists'      => 'Thương hiệu không tồn tại.',
            'name.required'        => 'Tên sản phẩm không được để trống.',
            'slug.required'        => 'Slug không được để trống.',
            'slug.unique'          => 'Slug sản phẩm đã tồn tại.',
            'status.in'            => 'Trạng thái sản phẩm không hợp lệ.',
        ];
    }
}