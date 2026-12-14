<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class ProductVariant extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'product_id',
        'sku',
        'color',
        'has_eq',
        'size',
        'price',
        'original_price',
        'stock',
        'image',
    ];

    protected $casts = [
        'has_eq'         => 'boolean',
        'price'          => 'decimal:2',
        'original_price' => 'decimal:2',
        'stock'          => 'integer',
    ];

    public function product()
    {
        return $this->belongsTo(Product::class);
    }
    public function cartItems()
    {
        return $this->hasMany(CartItem::class);
    }
}