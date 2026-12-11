<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\BrandResource;
use App\Models\Brand;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class BrandController extends Controller
{
    // Lấy danh sách thương hiệu
    public function index(): AnonymousResourceCollection
    {
        $brands = Brand::active()
            ->orderBy('id')
            ->paginate(12);

        return BrandResource::collection($brands);
    }

    // Lấy chi tiết theo ID
    public function showById($id): BrandResource
    {
        $brand = Brand::active()->findOrFail($id);

        return new BrandResource($brand);
    }

    // Lấy chi tiết theo Slug
    public function showBySlug($slug): BrandResource
    {
        $brand = Brand::active()
            ->where('slug', $slug)
            ->firstOrFail();

        return new BrandResource($brand);
    }
}