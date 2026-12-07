<?php

namespace App\Http\Controllers\Admin;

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
        
        $product->delete(); // Tự động điền thời gian vào cột deleted_at

        return response()->json([
            'message' => 'Đã chuyển sản phẩm vào thùng rác.'
        ], 200);
    }

    /**
     * 2. GET /api/products/trash
     * Xem danh sách các sản phẩm đã bị xóa mềm
     */
    public function trash()
    {
        // onlyTrashed() chỉ lấy các bản ghi có deleted_at khác NULL
        $trashedProducts = Product::onlyTrashed()->get();

        return ProductResource::collection($trashedProducts);
    }

    /**
     * 3. PATCH /api/products/{id}/restore
     * Khôi phục sản phẩm từ thùng rác
     */
    public function restore($id)
    {
        // findOrFail thông thường sẽ không tìm thấy bản ghi đã xóa mềm, phải dùng onlyTrashed()
        $product = Product::onlyTrashed()->findOrFail($id);
        
        $product->restore(); // Đặt deleted_at về NULL

        return response()->json([
            'message' => 'Khôi phục sản phẩm thành công.',
            'data'    => new ProductResource($product)
        ], 200);
    }

    /**
     * 4. DELETE /api/products/{id}/force-delete
     * Xóa vĩnh viễn sản phẩm khỏi CSDL MySQL
     */
    public function forceDelete($id)
    {
        $product = Product::onlyTrashed()->findOrFail($id);
        
        $product->forceDelete(); // Xóa hẳn dòng này khỏi bảng MySQL

        return response()->json([
            'message' => 'Đã xóa vĩnh viễn sản phẩm khỏi hệ thống.'
        ], 200);
    }
}