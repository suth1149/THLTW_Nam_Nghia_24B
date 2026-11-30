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

    // CREATE
    public function store(ProductRequest $request)
    {
        $product = Product::create($request->validated());
        return (new ProductResource($product))
            ->response()
            ->setStatusCode(201);
    }

    // EDIT
    public function update(ProductRequest $request, $id)
    {
        $product = Product::findOrFail($id);
        $product->update($request->validated());
        return new ProductResource($product);
    }

    // DELETE 
    public function destroy($id)
    {
        $product = Product::findOrFail($id);
        $product->delete();
        return response()->json([
            'message' => 'Xóa sản phẩm thành công'
        ], 200);
    }
}