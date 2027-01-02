<?php

use Illuminate\Support\Facades\Route;

use App\Http\Controllers\Api\AuthController;

// Public Controllers (cho khách xem)
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\BrandController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\CartController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\MomoPaymentController;

// Admin Controllers (cho Admin quản trị)
use App\Http\Controllers\Admin\CategoryController as AdminCategoryController;
use App\Http\Controllers\Admin\BrandController as AdminBrandController;
use App\Http\Controllers\Admin\ProductController as AdminProductController;
use App\Http\Controllers\Admin\OrderController as AdminOrderController;
use App\Http\Controllers\Admin\UserController as AdminUserController;
use App\Http\Controllers\Admin\UploadController as AdminUploadController;

/*-------------------------------------------------------------------------
|--------------------------------------------------------------------------
| AUTH PUBLIC ROUTES (Đăng ký / Đăng nhập): /api/...
|--------------------------------------------------------------------------
-------------------------------------------------------------------------*/

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

Route::post('/auth/send-register-otp', [AuthController::class, 'sendRegisterOtp']);
Route::post('/auth/verify-register-otp', [AuthController::class, 'verifyRegisterOtp']);
Route::post('/payments/momo/ipn', [MomoPaymentController::class, 'ipn']);

/*-------------------------------------------------------------------------
|--------------------------------------------------------------------------
| PUBLIC ROUTES (Khách xem hàng): /api/...
|--------------------------------------------------------------------------
-------------------------------------------------------------------------*/

// Category Public
Route::get('/categories', [CategoryController::class, 'index']);
Route::get('/categories/slug/{slug}', [CategoryController::class, 'showBySlug']);
Route::get('/categories/{id}', [CategoryController::class, 'showById'])->whereNumber('id');

// Brand Public
Route::get('/brands', [BrandController::class, 'index']);
Route::get('/brands/slug/{slug}', [BrandController::class, 'showBySlug']);
Route::get('/brands/{id}', [BrandController::class, 'showById'])->whereNumber('id');

// Product Public
Route::get('/products', [ProductController::class, 'index']);
Route::get('/products/slug/{slug}', [ProductController::class, 'showBySlug']);
Route::get('/products/{id}', [ProductController::class, 'showById'])->whereNumber('id');


/*-------------------------------------------------------------------------
|--------------------------------------------------------------------------
| PROTECTED ROUTES (Yêu cầu đăng nhập Sanctum): /api/...
|--------------------------------------------------------------------------
-------------------------------------------------------------------------*/

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::put('/me', [AuthController::class, 'updateProfile']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // Đổi mật khẩu qua OTP
    Route::post('/me/password/send-otp', [AuthController::class, 'sendPasswordOtp']);
    Route::post('/me/password/verify-otp', [AuthController::class, 'verifyPasswordOtp']);

    // Đổi email qua OTP
    Route::post('/me/email/send-otp', [AuthController::class, 'sendEmailOtp']);
    Route::post('/me/email/verify-otp', [AuthController::class, 'verifyEmailOtp']);

    // Giỏ hàng (cho user đã đăng nhập)
    Route::prefix('cart')->group(function () {
        Route::get('/', [CartController::class, 'index']);
        Route::delete('/', [CartController::class, 'clear']);

        Route::post('/items', [CartController::class, 'store']);
        Route::patch('/items/{cartItem}', [CartController::class, 'update']);
        Route::delete('/items/{cartItem}', [CartController::class, 'destroy']);
    });
    // order
    Route::get('/orders', [OrderController::class, 'index']);
    Route::post('/orders', [OrderController::class, 'store']);
    Route::get('/orders/{order}', [OrderController::class, 'show']);
    Route::post('/orders/{order}/cancel', [OrderController::class, 'cancel']);
    Route::get('/orders/{order}/payments', [MomoPaymentController::class, 'history']);
    Route::post('/payments/momo', [MomoPaymentController::class, 'initialize']);
    Route::get('/payments/{payment}/status', [MomoPaymentController::class, 'status']);
});


/*-------------------------------------------------------------------------
|--------------------------------------------------------------------------
| ADMIN ROUTES (Quản trị viên CRUD, xóa mềm): /api/admin/...
|--------------------------------------------------------------------------
-------------------------------------------------------------------------*/

Route::prefix('admin')->middleware(['auth:sanctum', 'role:admin,staff'])->group(function () {

    // ================= CATEGORIES ADMIN =================
    Route::get('/categories/trashed', [AdminCategoryController::class, 'trashed']);
    Route::post('/categories/{id}/restore', [AdminCategoryController::class, 'restore'])->whereNumber('id');
    Route::delete('/categories/{id}/force', [AdminCategoryController::class, 'forceDestroy'])->whereNumber('id');

    Route::get('/categories', [AdminCategoryController::class, 'index']);
    Route::get('/categories/{id}', [AdminCategoryController::class, 'showById'])->whereNumber('id');
    Route::post('/categories', [AdminCategoryController::class, 'store']);
    Route::put('/categories/{id}', [AdminCategoryController::class, 'update'])->whereNumber('id');
    Route::delete('/categories/{id}', [AdminCategoryController::class, 'destroy'])->whereNumber('id');


    // ================= BRANDS ADMIN =================
    Route::get('/brands/trashed', [AdminBrandController::class, 'trashed']);
    Route::post('/brands/{id}/restore', [AdminBrandController::class, 'restore'])->whereNumber('id');
    Route::delete('/brands/{id}/force', [AdminBrandController::class, 'forceDestroy'])->whereNumber('id');

    Route::get('/brands', [AdminBrandController::class, 'index']);
    Route::get('/brands/{id}', [AdminBrandController::class, 'showById'])->whereNumber('id');
    Route::post('/brands', [AdminBrandController::class, 'store']);
    Route::put('/brands/{id}', [AdminBrandController::class, 'update'])->whereNumber('id');
    Route::delete('/brands/{id}', [AdminBrandController::class, 'destroy'])->whereNumber('id');


    // ================= PRODUCTS ADMIN =================
    Route::get('/products/trashed', [AdminProductController::class, 'trashed']);
    Route::post('/products/{id}/restore', [AdminProductController::class, 'restore'])->whereNumber('id');
    Route::delete('/products/{id}/force', [AdminProductController::class, 'forceDestroy'])->whereNumber('id');

    Route::get('/products', [AdminProductController::class, 'index']);
    Route::get('/products/slug/{slug}', [AdminProductController::class, 'showBySlug']);
    Route::get('/products/{id}', [AdminProductController::class, 'showById'])->whereNumber('id');
    Route::post('/products', [AdminProductController::class, 'store']);
    Route::put('/products/{id}', [AdminProductController::class, 'update'])->whereNumber('id');
    Route::delete('/products/{id}', [AdminProductController::class, 'destroy'])->whereNumber('id');

    // ================= UPLOAD ADMIN =================
    Route::post('/upload', [AdminUploadController::class, 'store']);

    // ================= ORDERS ADMIN =================
    Route::get('/orders', [AdminOrderController::class, 'index']);
    Route::get('/orders/{id}', [AdminOrderController::class, 'show'])->whereNumber('id');
    Route::put('/orders/{id}/status', [AdminOrderController::class, 'updateStatus'])->whereNumber('id');

    // ================= USERS ADMIN (chỉ admin) =================
    Route::middleware('role:admin')->group(function () {
        Route::get('/users', [AdminUserController::class, 'index']);
        Route::get('/users/{id}', [AdminUserController::class, 'show'])->whereNumber('id');
        Route::put('/users/{id}', [AdminUserController::class, 'update'])->whereNumber('id');
    });
});
