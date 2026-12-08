<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\CategoryRequest;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class CategoryController extends Controller
{
    // GET /api/admin/categories?page=1&search=thoi  (danh mục gốc, thấy cả hidden)
    public function index(Request $request): AnonymousResourceCollection
    {
        $categories = Category::query()
            ->whereNull('parent_id')
            ->with('children')
            ->when($request->query('search'), fn ($q, $search) => $q->where('name', 'like', "%{$search}%"))
            ->orderBy('id')
            ->paginate(12);

        return CategoryResource::collection($categories);
    }

    // GET /api/admin/categories/{id}
    public function showById($id): CategoryResource
    {
        $category = Category::with('children')->findOrFail($id);

        return new CategoryResource($category);
    }

    // POST /api/admin/categories
    public function store(CategoryRequest $request)
    {
        $category = Category::create($request->validated());

        return (new CategoryResource($category))
            ->response()
            ->setStatusCode(201);
    }

    // PUT /api/admin/categories/{id}
    public function update(CategoryRequest $request, int $id): CategoryResource
    {
        $category = Category::findOrFail($id);
        $category->update($request->validated());

        return new CategoryResource($category);
    }

    // DELETE /api/admin/categories/{id}  (xóa mềm)
    public function destroy(int $id)
    {
        $category = Category::findOrFail($id);

        if ($category->children()->exists() || $category->products()->exists()) {
            return response()->json([
                'message' => 'Không thể xóa: danh mục còn danh mục con hoặc sản phẩm.',
            ], 409);
        }

        $category->delete();

        return response()->json(['message' => 'Đã xóa danh mục.']);
    }

    // GET /api/admin/categories/trashed?page=1  (danh sách đã xóa mềm)
    public function trashed(): AnonymousResourceCollection
    {
        $categories = Category::onlyTrashed()
            ->orderByDesc('deleted_at')
            ->paginate(12);

        return CategoryResource::collection($categories);
    }

    // POST /api/admin/categories/{id}/restore  (khôi phục)
    public function restore(int $id)
    {
        $category = Category::onlyTrashed()->findOrFail($id);

        // Danh mục cha đang bị xóa mềm thì phải khôi phục cha trước
        if (
            $category->parent_id
            && Category::onlyTrashed()->whereKey($category->parent_id)->exists()
        ) {
            return response()->json([
                'message' => 'Không thể khôi phục: danh mục cha đang bị xóa, hãy khôi phục danh mục cha trước.',
            ], 409);
        }

        $category->restore();

        return new CategoryResource($category);
    }

    // DELETE /api/admin/categories/{id}/force  (xóa vĩnh viễn)
    public function forceDestroy(int $id)
    {
        $category = Category::onlyTrashed()->findOrFail($id);

        // Con và sản phẩm đã xóa mềm vẫn còn khóa ngoại trỏ tới danh mục này
        if (
            $category->children()->withTrashed()->exists()
            || $category->products()->withTrashed()->exists()
        ) {
            return response()->json([
                'message' => 'Không thể xóa vĩnh viễn: danh mục vẫn còn danh mục con hoặc sản phẩm (kể cả đã xóa mềm).',
            ], 409);
        }

        $category->forceDelete();

        return response()->json(['message' => 'Đã xóa vĩnh viễn danh mục.']);
    }
}