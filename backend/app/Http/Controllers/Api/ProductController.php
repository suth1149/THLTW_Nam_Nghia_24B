<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ProductController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        $products = Product::approved()
            ->with(['category', 'brand', 'variants'])
            ->orderByDesc('id')
            ->paginate(12);

        return ProductResource::collection($products);
    }

    public function showById($id): ProductResource
    {
        $product = Product::approved()
            ->with(['category', 'brand', 'images', 'variants'])
            ->findOrFail($id);

        return new ProductResource($product);
    }

    public function showBySlug($slug): ProductResource
    {
        $product = Product::approved()
            ->with(['category', 'brand', 'images', 'variants'])
            ->where('slug', $slug)
            ->firstOrFail();

        return new ProductResource($product);
    }
}