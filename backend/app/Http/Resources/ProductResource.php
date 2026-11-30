<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'          => $this->id,
            'shop_id'     => $this->shop_id,
            'name'        => $this->name,
            'slug'        => $this->slug,
            'description' => $this->description,
            'thumbnail'   => $this->thumbnail,
            'status'      => $this->status,
            'views_count' => $this->views_count,
            'sold_count'  => $this->sold_count,
            'category'    => new CategoryResource($this->whenLoaded('category')),
            'brand'       => new BrandResource($this->whenLoaded('brand')),
            'images'      => $this->whenLoaded('images', function () {
                return $this->images->pluck('image_path');
            }),
            'variants'    => $this->whenLoaded('variants', function () {
                return $this->variants->map(function ($variant) {
                    return [
                        'id'             => $variant->id,
                        'sku'            => $variant->sku,
                        'price'          => $variant->price,
                        'sale_price'     => $variant->sale_price,
                        'stock_quantity' => $variant->stock_quantity,
                    ];
                });
            }),
        ];
    }
}