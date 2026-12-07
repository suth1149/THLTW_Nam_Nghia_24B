<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Http\Requests\ProductRequest;
use App\Models\Product;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ProductController extends Controller
{
    // Lấy danh sách sản phẩm
    public function index(): AnonymousResourceCollection
    {
        $products =  Product::approved()
            ->with(['category','brand'])
            ->orderByDesc('id')
            ->paginate(12);

        return ProductResource::collection($products);
    }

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