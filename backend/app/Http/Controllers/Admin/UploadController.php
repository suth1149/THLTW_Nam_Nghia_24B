<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UploadController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ], [
            'image.required' => 'Vui lòng chọn tệp ảnh.',
            'image.image'    => 'Tệp tải lên phải là hình ảnh.',
            'image.mimes'    => 'Chỉ hỗ trợ định dạng jpg, jpeg, png, webp.',
            'image.max'      => 'Dung lượng ảnh tối đa 5MB.',
        ]);

        $storedPath = $request->file('image')->store('products', 'public');
        $relativePath = '/storage/' . $storedPath;

        return response()->json([
            'path' => $relativePath,
            'url'  => asset('storage/' . $storedPath),
        ], 201);
    }
}

