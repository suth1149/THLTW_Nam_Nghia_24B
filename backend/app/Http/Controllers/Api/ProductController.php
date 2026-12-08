<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Http\Requests\ProductRequest;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ProductController extends Controller
{
    // GET /api/admin/products?page=1&search=guitar
    public function index(Request $request): AnonymousResourceCollection
    {
        $products = Product::query()
            ->with(['category', 'brand'])
            ->when($request->query('search'), fn ($q, $search) => $q->where('name', 'like', "%{$search}%"))
            ->orderByDesc('id')
            ->paginate(12);

        return ProductResource::collection($products);
    }

    // GET /api/admin/products/{id}
    public function showById($id): ProductResource
    {
        $product = Product::with(['category', 'brand', 'images', 'variants'])
            ->findOrFail($id);

        return new ProductResource($product);
    }

    // GET /api/admin/products/slug/{slug}
    public function showBySlug($slug): ProductResource
    {
        $product = Product::with(['category', 'brand', 'images', 'variants'])
            ->where('slug', $slug)
            ->firstOrFail();

        return new ProductResource($product);
    }

    // POST /api/admin/products
    public function store(ProductRequest $request)
    {
        $product = Product::create($request->validated());

        return (new ProductResource($product))
            ->response()
            ->setStatusCode(201);
    }

    // PUT /api/admin/products/{id}
    public function update(ProductRequest $request, $id): ProductResource
    {
        $product = Product::findOrFail($id);
        $product->update($request->validated());

        return new ProductResource($product);
    }

    // DELETE /api/admin/products/{id} (Xóa mềm)
    public function destroy($id)
    {
        $product = Product::findOrFail($id);
        $product->delete();

        return response()->json([
            'message' => 'Đã chuyển sản phẩm vào thùng rác.'
        ], 200);
    }

    // GET /api/admin/products/trashed?page=1 (Phân trang danh sách đã xóa mềm)
    public function trashed(): AnonymousResourceCollection
    {
        $trashedProducts = Product::onlyTrashed()
            ->with(['category', 'brand'])
            ->orderByDesc('deleted_at')
            ->paginate(12);

        return ProductResource::collection($trashedProducts);
    }

    // POST /api/admin/products/{id}/restore (Khôi phục)
    public function restore($id): ProductResource
    {
        $product = Product::onlyTrashed()->findOrFail($id);
        $product->restore();

        return new ProductResource($product);
    }

    // DELETE 
    public function forceDestroy($id)
    {
        $product = Product::onlyTrashed()->findOrFail($id);
        
        if ($product->orderDetails()->exists()) {
            return response()->json([
                'message' => 'Không thể xóa vĩnh viễn: sản phẩm đã từng nằm trong đơn hàng của khách.',
            ], 409);
        }

        $product->forceDelete();

        return response()->json([
            'message' => 'Đã xóa vĩnh viễn sản phẩm khỏi hệ thống.'
        ], 200);
    }
}