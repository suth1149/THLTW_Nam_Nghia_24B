<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\BrandRequest;
use App\Http\Resources\BrandResource;
use App\Models\Brand;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class BrandController extends Controller
{
    // Lấy danh sách thương hiệu
    public function index(): AnonymousResourceCollection
    {
        $brands = Brand::orderBy('id')->paginate(12);

        return BrandResource::collection($brands);
    }

    // Lấy chi tiết theo ID
    public function showById($id): BrandResource
    {
        $brand = Brand::findOrFail($id);
        return new BrandResource($brand);
    }

    // Lấy chi tiết theo Slug
    public function showBySlug($slug): BrandResource
    {
        $brand = Brand::where('slug', $slug)->firstOrFail();
        return new BrandResource($brand);
    }

    // POST /api/brands
    public function store(BrandRequest $request)
    {
        $brand = Brand::create($request->validated());

        return (new BrandResource($brand))
            ->response()
            ->setStatusCode(201);
    }

    // PUT /api/brands/{id}
    public function update(BrandRequest $request, int $id): BrandResource
    {
        $brand = Brand::findOrFail($id);
        $brand->update($request->validated());

        return new BrandResource($brand);
    }

    // DELETE /api/brands/{id}
    public function destroy(int $id)
    {
        $brand = Brand::findOrFail($id);

        if ($brand->products()->exists()) {
            return response()->json([
                'message' => 'Không thể xóa: thương hiệu còn sản phẩm.',
            ], 409);
        }

        $brand->delete();

        return response()->json(['message' => 'Đã xóa thương hiệu.']);
    }

    // GET /api/brands/trashed?page=1  (danh sách đã xóa mềm)
    public function trashed(): AnonymousResourceCollection
    {
        $brands = Brand::onlyTrashed()
            ->orderByDesc('deleted_at')
            ->paginate(12);

        return BrandResource::collection($brands);
    }

    // POST /api/brands/{id}/restore  (khôi phục)
    public function restore(int $id)
    {
        $brand = Brand::onlyTrashed()->findOrFail($id);
        $brand->restore();

        return new BrandResource($brand);
    }

    // DELETE /api/brands/{id}/force 
    public function forceDestroy(int $id)
    {
        $brand = Brand::onlyTrashed()->findOrFail($id);

        // Sản phẩm đã xóa mềm vẫn còn khóa ngoại trỏ tới thương hiệu này
        if ($brand->products()->withTrashed()->exists()) {
            return response()->json([
                'message' => 'Không thể xóa vĩnh viễn: thương hiệu vẫn còn sản phẩm (kể cả đã xóa mềm).',
            ], 409);
        }

        $brand->forceDelete();

        return response()->json(['message' => 'Đã xóa vĩnh viễn thương hiệu.']);
    }
}