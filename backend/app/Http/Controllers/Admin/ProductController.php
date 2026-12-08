<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Http\Requests\ProductRequest;
use App\Models\Product;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ProductController extends Controller
{
    /**
     * Lấy danh sách tất cả sản phẩm cho Admin (không lọc status)
     */
    public function index(): AnonymousResourceCollection
    {
        $products = Product::with(['category', 'brand'])
            ->orderByDesc('id')
            ->paginate(12);

        return ProductResource::collection($products);
    }

    /**
     * Lấy chi tiết sản phẩm theo ID
     */
    public function showById($id): ProductResource
    {
        $product = Product::with(['category', 'brand', 'images', 'variants'])
            ->findOrFail($id);

        return new ProductResource($product);
    }

    /**
     * Lấy chi tiết sản phẩm theo Slug
     */
    public function showBySlug($slug): ProductResource
    {
        $product = Product::with(['category', 'brand', 'images', 'variants'])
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

    // DELETE (Xóa mềm)
    public function destroy($id)
    {
        $product = Product::findOrFail($id);
        $product->delete();

        return response()->json([
            'message' => 'Đã chuyển sản phẩm vào thùng rác.'
        ], 200);
    }

    // Xem danh sách thùng rác
    public function trashed(): AnonymousResourceCollection
    {
        $trashedProducts = Product::onlyTrashed()
            ->with(['category', 'brand'])
            ->orderByDesc('deleted_at')
            ->get();

        return ProductResource::collection($trashedProducts);
    }

    // Khôi phục từ thùng rác
    public function restore($id)
    {
        $product = Product::onlyTrashed()->findOrFail($id);
        $product->restore();

        return response()->json([
            'message' => 'Khôi phục sản phẩm thành công.',
            'data'    => new ProductResource($product)
        ], 200);
    }

    // Xóa vĩnh viễn
    public function forceDelete($id)
    {
        $product = Product::onlyTrashed()->findOrFail($id);
        $product->forceDelete();

        return response()->json([
            'message' => 'Đã xóa vĩnh viễn sản phẩm khỏi hệ thống.'
        ], 200);
    }
}