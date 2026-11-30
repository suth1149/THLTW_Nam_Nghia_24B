<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\BrandController;
use App\Http\Controllers\Api\ProductController;


// Category Routes
Route::get('/catergories', [CategoryController::class, 'index']);
Route::get('/categories/{id}', [CategoryController::class, 'showById'])->whereNumber('id');
Route::get('/categories/slug/{slug}', [CategoryController::class, 'showBySlug']);

// Brand Routes
Route::get('/brands', [BrandController::class, 'index']);
Route::get('/brands/{id}', [BrandController::class, 'showById'])->whereNumber('id');
Route::get('/brands/slug/{slug}', [BrandController::class, 'showBySlug']);

// Product Routes
Route::get('/products', [ProductController::class, 'index']);
Route::get('/products/{id}', [ProductController::class, 'showById'])->whereNumber('id');
Route::get('/products/slug/{slug}', [ProductController::class, 'showBySlug']);