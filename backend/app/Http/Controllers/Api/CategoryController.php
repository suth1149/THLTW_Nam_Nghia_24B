<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CategoryResource;
use App\Models\Category;

class CategoryController extends Controller
{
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