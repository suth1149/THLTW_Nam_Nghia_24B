<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Support\Str;

class ProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->filled('name') && !$this->filled('slug')) {
            $this->merge([
                'slug' => Str::slug($this->input('name')),
            ]);
        }
    }

    public function rules(): array
    {
        $productId = $this->route('id') ?? $this->route('product');
        $isUpdate = in_array($this->method(), ['PUT', 'PATCH'], true);

        $reqRule = $isUpdate ? 'sometimes' : 'required';

        return [
            'shop_id'     => array_filter([$reqRule, 'required', 'integer', 'exists:shops,id']),
            'category_id' => array_filter([$reqRule, 'required', 'integer', 'exists:categories,id']),
            'brand_id'    => ['nullable', 'integer', 'exists:brands,id'],
            'name'        => array_filter([$reqRule, 'required', 'string', 'max:255']),
            'slug'        => [
                'nullable',
                'string',
                'max:255',
                Rule::unique('products', 'slug')->ignore($productId),
            ],
            'description' => ['nullable', 'string'],
            'thumbnail'   => array_filter([$reqRule, 'required', 'string', 'max:255']),
            'price'       => array_filter([$reqRule, 'required', 'numeric', 'min:0']),
            'stock'       => array_filter([$reqRule, 'required', 'integer', 'min:0']),
            'status'      => ['nullable', 'in:draft,pending,approved,rejected,hidden'],
        ];
    }
}