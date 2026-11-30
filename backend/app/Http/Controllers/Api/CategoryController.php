<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\CategoryRequest;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class CategoryController extends Controller
{
    // Lấy danh sách danh mục
    public function index(): AnonymousResourceCollection
    {
        $categories = Category::active()
            ->whereNull('parent_id')
            ->with(['children' => fn($q) => $q->active()])
            ->orderBy('id')
            ->paginate(12);

        return CategoryResource::collection($categories);
    }
    // Lấy chi tiết theo ID
    public function showById($id): CategoryResource
    {
        $category = Category::active()
            ->with(['children' => fn($q) => $q->active()])
            ->findOrFail($id);

        return new CategoryResource($category);
    }

    // Lấy chi tiết theo Slug
    public function showBySlug($slug): CategoryResource
    {
        $category = Category::active()
            ->with(['children' => fn($q) => $q->active()])
            ->where('slug', $slug)
            ->firstOrFail();

        return new CategoryResource($category);
    }

        // POST /api/categories
    public function store(CategoryRequest $request): JsonResponse
    {
        $category = Category::create($request->validated());

        return (new CategoryResource($category))
            ->response()
            ->setStatusCode(201);
    }

    // PUT /api/categories/{id}
    public function update(CategoryRequest $request, int $id): CategoryResource
    {
        $category = Category::findOrFail($id);
        $category->update($request->validated());

        return new CategoryResource($category);
    }

    // DELETE /api/categories/{id}
    public function destroy(int $id): JsonResponse
    {
        $category = Category::findOrFail($id);

        // Không xóa nếu còn danh mục con hoặc còn sản phẩm (tránh lỗi khóa ngoại)
        if ($category->children()->exists() || $category->products()->exists()) {
            return response()->json([
                'message' => 'Không thể xóa: danh mục còn danh mục con hoặc sản phẩm.',
            ], 409);
        }

        $category->delete();

        return response()->json(['message' => 'Đã xóa danh mục.']);
    }
}