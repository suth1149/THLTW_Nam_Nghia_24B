<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use Illuminate\Http\Resources\JsonApi\AnonymousResourceCollection;
use Illuminate\View\AnonymousComponent;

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
}