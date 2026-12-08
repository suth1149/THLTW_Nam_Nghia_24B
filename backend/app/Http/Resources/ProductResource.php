<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'              => $this->id,
            'name'            => $this->name,
            'slug'            => $this->slug,
            'description'     => $this->description,
            'specifications'  => $this->specifications,
            'thumbnail'       => $this->thumbnail,
            'warranty_months' => $this->warranty_months,
            'is_featured'     => (bool) $this->is_featured,
            'status'          => $this->status,
            'created_at'      => $this->created_at?->format('Y-m-d H:i:s'),
            
            // Thông tin danh mục & thương hiệu khi được Eager Load
            'category'        => new CategoryResource($this->whenLoaded('category')),
            'brand'           => new BrandResource($this->whenLoaded('brand')),
            
            // Bộ ảnh sản phẩm
            'images'          => $this->whenLoaded('images', function () {
                return $this->images->pluck('image');
            }),

            // Danh sách biến thể nhạc cụ (Màu sắc, EQ, Size, Giá, Kho)
            'variants'        => $this->whenLoaded('variants', function () {
                return $this->variants->map(function ($variant) {
                    return [
                        'id'             => $variant->id,
                        'sku'            => $variant->sku,
                        'color'          => $variant->color,
                        'has_eq'         => (bool) $variant->has_eq,
                        'size'           => $variant->size,
                        'price'          => (float) $variant->price,
                        'original_price' => $variant->original_price ? (float) $variant->original_price : null,
                        'stock'          => (int) $variant->stock,
                        'image'          => $variant->image,
                    ];
                });
            }),
        ];
    }
}