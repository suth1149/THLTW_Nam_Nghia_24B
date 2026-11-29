<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;

class ProductController extends Controller
{
    // Lấy chi tiết theo ID
    public function showById($id): ProductResource
    {
        $product = Product::approved()
            ->with(['category', 'brand', 'images', 'variants'])
            ->findOrFail($id);

        return new ProductResource($product);
    }

    // Lấy chi tiết theo Slug
    public function showBySlug($slug): ProductResource
    {
        $product = Product::approved()
            ->with(['category', 'brand', 'images', 'variants'])
            ->where('slug', $slug)
            ->firstOrFail();

        return new ProductResource($product);
    }
}