<?php

namespace App\Http\Requests;

use App\Models\ProductVariant;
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

        if ($this->has('variants') && is_array($this->input('variants'))) {
            $normalized = array_map(function ($item) {
                if (! is_array($item)) {
                    return $item;
                }
                if (array_key_exists('sku', $item) && is_string($item['sku'])) {
                    $trimmed = trim($item['sku']);
                    $item['sku'] = $trimmed === '' ? null : $trimmed;
                }
                if (array_key_exists('original_price', $item) && $item['original_price'] === '') {
                    $item['original_price'] = null;
                }
                return $item;
            }, $this->input('variants'));

            $this->merge(['variants' => $normalized]);
        }
    }

    public function rules(): array
    {
        $productId = $this->route('id') ?? $this->route('product');
        $isUpdate  = in_array($this->method(), ['PUT', 'PATCH'], true);

        $reqRule = $isUpdate ? 'sometimes' : 'required';

        return [
            'category_id' => [
                $reqRule,
                'integer',
                Rule::exists('categories', 'id')->whereNull('deleted_at'),
            ],
            'brand_id' => [
                'nullable',
                'integer',
                Rule::exists('brands', 'id')->whereNull('deleted_at'),
            ],
            'name' => [$reqRule, 'string', 'max:255'],
            'slug' => [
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

            'images'              => ['sometimes', 'array'],
            'images.*.image_path' => ['required', 'string', 'max:255'],
            'images.*.sort_order' => ['nullable', 'integer', 'min:0'],

            'variants'                  => ['sometimes', 'array'],
            'variants.*.id'             => ['nullable', 'integer'],
            'variants.*.sku'            => ['nullable', 'string', 'max:100'],
            'variants.*.color'          => ['nullable', 'string', 'max:100'],
            'variants.*.has_eq'         => ['nullable', 'boolean'],
            'variants.*.size'           => ['nullable', 'string', 'max:100'],
            'variants.*.price'          => ['required', 'numeric', 'min:0'],
            'variants.*.original_price' => ['nullable', 'numeric', 'min:0'],
            'variants.*.stock'          => ['required', 'integer', 'min:0'],
            'variants.*.image'          => ['nullable', 'string', 'max:255'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator): void {
            $variants = $this->input('variants');
            if (! is_array($variants)) {
                return;
            }

            $productId = $this->route('id') ?? $this->route('product');
            $seenSkus = [];

            foreach ($variants as $index => $variant) {
                if (! is_array($variant)) {
                    continue;
                }

                $variantId = $variant['id'] ?? null;
                $sku = $variant['sku'] ?? null;
                if (is_string($sku) && $sku !== '') {
                    $lowerSku = mb_strtolower($sku);
                    if (isset($seenSkus[$lowerSku])) {
                        $validator->errors()->add(
                            "variants.{$index}.sku",
                            'Mã SKU bị trùng lặp trong danh sách biến thể.'
                        );
                    } else {
                        $seenSkus[$lowerSku] = true;

                        $skuExists = ProductVariant::query()
                            ->whereNull('deleted_at')
                            ->where('sku', $sku)
                            ->when($variantId !== null && $variantId !== '', fn ($q) => $q->where('id', '!=', $variantId))
                            ->exists();

                        if ($skuExists) {
                            $validator->errors()->add(
                                "variants.{$index}.sku",
                                'Mã SKU đã tồn tại.'
                            );
                        }
                    }
                }

                if ($variantId !== null && $variantId !== '') {
                    if (! $productId) {
                        $validator->errors()->add(
                            "variants.{$index}.id",
                            'Không thể truyền ID biến thể khi tạo mới sản phẩm.'
                        );
                    } else {
                        $belongsToProduct = ProductVariant::query()
                            ->where('product_id', $productId)
                            ->whereKey($variantId)
                            ->exists();

                        if (! $belongsToProduct) {
                            $validator->errors()->add(
                                "variants.{$index}.id",
                                'Biến thể không thuộc sản phẩm đang chỉnh sửa.'
                            );
                        }
                    }
                }
            }
        });
    }

    public function messages(): array
    {
        return [
            'category_id.required'          => 'Vui lòng chọn danh mục sản phẩm.',
            'category_id.exists'            => 'Danh mục sản phẩm không tồn tại.',
            'brand_id.exists'               => 'Thương hiệu không tồn tại.',
            'name.required'                 => 'Tên sản phẩm không được để trống.',
            'slug.required'                 => 'Slug không được để trống.',
            'slug.unique'                   => 'Slug sản phẩm đã tồn tại.',
            'status.in'                     => 'Trạng thái sản phẩm không hợp lệ.',
            'images.*.image_path.required'  => 'Đường dẫn ảnh không được để trống.',
            'variants.*.sku.unique'         => 'Mã SKU đã tồn tại.',
            'variants.*.price.required'     => 'Giá bán không được để trống.',
            'variants.*.price.numeric'      => 'Giá bán phải là số.',
            'variants.*.stock.required'     => 'Tồn kho không được để trống.',
            'variants.*.stock.integer'      => 'Tồn kho phải là số nguyên.',
        ];
    }
}
