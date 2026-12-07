<?php

use Illuminate\Support\Facades\Route;

// Import Public Controllers (cho khách xem)
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\BrandController;
use App\Http\Controllers\Api\ProductController;

// Import Admin Controllers (cho Admin quản trị)
use App\Http\Controllers\Admin\CategoryController as AdminCategoryController;
use App\Http\Controllers\Admin\BrandController as AdminBrandController;
use App\Http\Controllers\Admin\ProductController as AdminProductController;

/*
|--------------------------------------------------------------------------
| PUBLIC ROUTES (Khách xem hàng / Người dùng chung)
|--------------------------------------------------------------------------
*/

// Category Routes (Public)
Route::get('/categories', [CategoryController::class, 'index']);
Route::get('/categories/{id}', [CategoryController::class, 'showById'])->whereNumber('id');
Route::get('/categories/slug/{slug}', [CategoryController::class, 'showBySlug']);

// Brand Routes (Public)
Route::get('/brands', [BrandController::class, 'index']);
Route::get('/brands/{id}', [BrandController::class, 'showById'])->whereNumber('id');
Route::get('/brands/slug/{slug}', [BrandController::class, 'showBySlug']);

// Product Routes (Public)
Route::get('/products', [ProductController::class, 'index']);
Route::get('/products/{id}', [ProductController::class, 'showById'])->whereNumber('id');
Route::get('/products/slug/{slug}', [ProductController::class, 'showBySlug']);


/*
|--------------------------------------------------------------------------
| ADMIN ROUTES (Quản trị viên CRUD / Quản lý hệ thống)
| URL có tiền tố: /api/admin/...
|--------------------------------------------------------------------------
*/
Route::prefix('admin')->group(function () {
    
    // CRUD Danh mục
    Route::get('/categories', [AdminCategoryController::class, 'index']);
    Route::get('/categories/{id}', [AdminCategoryController::class, 'show'])->whereNumber('id');
    Route::post('/categories', [AdminCategoryController::class, 'store']);
    Route::put('/categories/{id}', [AdminCategoryController::class, 'update']);
    Route::delete('/categories/{id}', [AdminCategoryController::class, 'destroy']);

    // CRUD Thương hiệu
    Route::get('/brands', [AdminBrandController::class, 'index']);
    Route::get('/brands/{id}', [AdminBrandController::class, 'show'])->whereNumber('id');
    Route::post('/brands', [AdminBrandController::class, 'store']);
    Route::put('/brands/{id}', [AdminBrandController::class, 'update']);
    Route::delete('/brands/{id}', [AdminBrandController::class, 'destroy']);

    // CRUD Sản phẩm
    Route::get('/products', [AdminProductController::class, 'index']);
    Route::get('/products/{id}', [AdminProductController::class, 'show'])->whereNumber('id');
    Route::post('/products', [AdminProductController::class, 'store']);
    Route::put('/products/{id}', [AdminProductController::class, 'update']);
    Route::delete('/products/{id}', [AdminProductController::class, 'destroy']);

    Route::get('/products/trash', [ProductController::class, 'trash']);
   
    Route::patch('/products/{id}/restore', [ProductController::class, 'restore']);
   
    Route::delete('/products/{id}/force-delete', [ProductController::class, 'forceDelete']);

    Route::apiResource('products', ProductController::class);
  
});