<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderDetailResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'order_id' => $this->order_id,
            'product_id' => $this->product_id,
            'product_variant_id' => $this->product_variant_id,
            'product_name' => $this->product_name,
            'variant_info' => $this->variant_info,
            'price' => (float) $this->price,
            'quantity' => (int) $this->quantity,
            'total_price' => (float) $this->total_price,
            'image' => $this->productVariant?->image ?? $this->product?->thumbnail,
            'product_slug' => $this->product?->slug,
            'is_reviewed' => $this->whenLoaded('review', fn () => $this->review !== null),
        ];
    }
}