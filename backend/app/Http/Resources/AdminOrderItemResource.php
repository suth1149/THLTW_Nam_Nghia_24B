<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AdminOrderItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'product_id' => $this->product_id,
            'product_variant_id' => $this->product_variant_id,
            'product_name' => $this->product_name,
            'variant_info' => $this->variant_info,
            'sku' => $this->whenLoaded('productVariant', fn () => $this->productVariant?->sku),
            'price' => (float) $this->price,
            'quantity' => (int) $this->quantity,
            'total_price' => (float) $this->total_price,
        ];
    }
}

