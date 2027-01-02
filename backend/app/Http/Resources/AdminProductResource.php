<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AdminProductResource extends JsonResource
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
            'updated_at'      => $this->updated_at?->format('Y-m-d H:i:s'),
            'deleted_at'      => $this->deleted_at?->format('Y-m-d H:i:s'),

            'category'        => new CategoryResource($this->whenLoaded('category')),
            'brand'           => new BrandResource($this->whenLoaded('brand')),

            'images'          => $this->whenLoaded('images', function () {
                return $this->images
                    ->sortBy('sort_order')
                    ->values()
                    ->map(fn ($img) => [
                        'id'         => $img->id,
                        'image_path' => $img->image_path,
                        'sort_order' => (int) $img->sort_order,
                    ]);
            }),

            'variants'        => $this->whenLoaded('variants', function () {
                return $this->variants->map(function ($variant) {
                    return [
                        'id'             => $variant->id,
                        'sku'            => $variant->sku,
                        'color'          => $variant->color,
                        'has_eq'         => (bool) $variant->has_eq,
                        'size'           => $variant->size,
                        'price'          => (float) $variant->price,
                        'original_price' => $variant->original_price !== null ? (float) $variant->original_price : null,
                        'stock'          => (int) $variant->stock,
                        'image'          => $variant->image,
                    ];
                });
            }),
        ];
    }
}

