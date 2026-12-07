<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\BrandController;
use App\Http\Controllers\Api\ProductController;


//----------------------------------------------------------------------------------------------
// ------------------Category Routes------------------------------------------------------------
//----------------------------------------------------------------------------------------------
Route::get('/categories', [CategoryController::class, 'index']);
Route::get('/categories/trashed', [CategoryController::class, 'trashed']);
Route::get('/categories/{id}', [CategoryController::class, 'showById'])->whereNumber('id');
Route::get('/categories/slug/{slug}', [CategoryController::class, 'showBySlug']);

//CRUD CATE 
Route::post('/categories', [CategoryController::class, 'store']);
Route::put('/categories/{id}', [CategoryController::class, 'update']);
Route::delete('/categories/{id}', [CategoryController::class, 'destroy']);
Route::post('/categories/{id}/restore', [CategoryController::class, 'restore'])->whereNumber('id');
Route::delete('/categories/{id}/force', [CategoryController::class, 'forceDestroy'])->whereNumber('id');


//----------------------------------------------------------------------------------------------
// ------------------Brand Routes---------------------------------------------------------------
//----------------------------------------------------------------------------------------------
Route::get('/brands', [BrandController::class, 'index']);
Route::get('/brands/trashed', [BrandController::class, 'trashed']);
Route::get('/brands/{id}', [BrandController::class, 'showById'])->whereNumber('id');
Route::get('/brands/slug/{slug}', [BrandController::class, 'showBySlug']);

//CRUD BRAND 
Route::post('/brands', [BrandController::class, 'store']);
Route::put('/brands/{id}', [BrandController::class, 'update']);
Route::delete('/brands/{id}', [BrandController::class, 'destroy']);
Route::post('/brands/{id}/restore', [BrandController::class, 'restore'])->whereNumber('id');
Route::delete('/brands/{id}/force', [BrandController::class, 'forceDestroy'])->whereNumber('id');


//----------------------------------------------------------------------------------------------
// ------------------Product Routes------------------------------------------------------------- 
//----------------------------------------------------------------------------------------------
Route::get('/products', [ProductController::class, 'index']);
Route::get('/products/{id}', [ProductController::class, 'showById'])->whereNumber('id');
Route::get('/products/slug/{slug}', [ProductController::class, 'showBySlug']);

// Route::apiResource('products', ProductController::class);
//CRUD PRODUCT
Route::post('/products', [ProductController::class, 'store']);
Route::put('/products/{id}', [ProductController::class, 'update']);
Route::delete('/products/{id}', [ProductController::class, 'destroy']);