<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\BrandRequest;
use App\Http\Resources\BrandResource;
use App\Models\Brand;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class BrandController extends Controller
{
    // GET /api/admin/brands?page=1&search=nike
    public function index(Request $request): AnonymousResourceCollection
    {
        $brands = Brand::query()
            ->when($request->query('search'), fn ($q, $search) => $q->where('name', 'like', "%{$search}%"))
            ->orderBy('id')
            ->paginate(12);

        return BrandResource::collection($brands);
    }

    // GET /api/admin/brands/{id}
    public function showById($id): BrandResource
    {
        $brand = Brand::findOrFail($id);
        return new BrandResource($brand);
    }

    // POST /api/admin/brands
    public function store(BrandRequest $request)
    {
        $brand = Brand::create($request->validated());

        return (new BrandResource($brand))
            ->response()
            ->setStatusCode(201);
    }

    // PUT /api/admin/brands/{id}
    public function update(BrandRequest $request, int $id): BrandResource
    {
        $brand = Brand::findOrFail($id);
        $brand->update($request->validated());

        return new BrandResource($brand);
    }

    // DELETE /api/admin/brands/{id}  (xóa mềm)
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

    // GET /api/admin/brands/trashed?page=1  (danh sách đã xóa mềm)
    public function trashed(): AnonymousResourceCollection
    {
        $brands = Brand::onlyTrashed()
            ->orderByDesc('deleted_at')
            ->paginate(12);

        return BrandResource::collection($brands);
    }

    // POST /api/admin/brands/{id}/restore  (khôi phục)
    public function restore(int $id)
    {
        $brand = Brand::onlyTrashed()->findOrFail($id);
        $brand->restore();

        return new BrandResource($brand);
    }

    // DELETE /api/admin/brands/{id}/force  (xóa vĩnh viễn)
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