<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\AdminProductResource;
use App\Http\Requests\ProductRequest;
use App\Models\Product;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class ProductController extends Controller
{
    private function applyFilters($query, Request $request): void
    {
        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%");
                if (ctype_digit($search)) {
                    $q->orWhere('id', (int) $search);
                }
            });
        }

        $status = trim((string) $request->query('status', ''));
        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }
    }

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Product::with(['category', 'brand'])
            ->orderByDesc('id');

        $this->applyFilters($query, $request);

        return AdminProductResource::collection($query->paginate(12));
    }

    public function showById($id): AdminProductResource
    {
        $product = Product::with(['category', 'brand', 'images', 'variants'])
            ->findOrFail($id);

        return new AdminProductResource($product);
    }

    public function showBySlug($slug): AdminProductResource
    {
        $product = Product::with(['category', 'brand', 'images', 'variants'])
            ->where('slug', $slug)
            ->firstOrFail();

        return new AdminProductResource($product);
    }

    private function syncRelations(Product $product, ProductRequest $request, array $validated): void
    {
        if ($request->has('images')) {
            $product->images()->delete();
            foreach (($validated['images'] ?? []) as $index => $img) {
                $product->images()->create([
                    'image_path' => $img['image_path'],
                    'sort_order' => $img['sort_order'] ?? $index,
                ]);
            }
        }

        if ($request->has('variants')) {
            $incomingVariants = $validated['variants'] ?? [];
            $keptIds = [];

            foreach ($incomingVariants as $variantData) {
                $variantId = $variantData['id'] ?? null;
                $attrs = [
                    'sku'            => $variantData['sku'] ?? null,
                    'color'          => $variantData['color'] ?? null,
                    'has_eq'         => (bool) ($variantData['has_eq'] ?? false),
                    'size'           => $variantData['size'] ?? null,
                    'price'          => $variantData['price'],
                    'original_price' => $variantData['original_price'] ?? null,
                    'stock'          => (int) $variantData['stock'],
                    'image'          => $variantData['image'] ?? null,
                ];

                if ($variantId) {
                    $variant = $product->variants()->whereKey($variantId)->first();
                    if ($variant) {
                        $variant->update($attrs);
                        $keptIds[] = $variant->id;
                    }
                } else {
                    $created = $product->variants()->create($attrs);
                    $keptIds[] = $created->id;
                }
            }

            $product->variants()->whereNotIn('id', $keptIds)->delete();
        }
    }

    // CREATE
    public function store(ProductRequest $request)
    {
        $validated = $request->validated();

        $product = DB::transaction(function () use ($request, $validated) {
            $productData = collect($validated)->except(['images', 'variants'])->all();
            $product = Product::create($productData);
            $this->syncRelations($product, $request, $validated);
            return $product->load(['category', 'brand', 'images', 'variants']);
        });

        return (new AdminProductResource($product))
            ->response()
            ->setStatusCode(201);
    }

    // EDIT
    public function update(ProductRequest $request, $id)
    {
        $product = Product::findOrFail($id);
        $validated = $request->validated();

        $product = DB::transaction(function () use ($product, $request, $validated) {
            $productData = collect($validated)->except(['images', 'variants'])->all();
            $product->update($productData);
            $this->syncRelations($product, $request, $validated);
            return $product->load(['category', 'brand', 'images', 'variants']);
        });

        return new AdminProductResource($product);
    }

    // DELETE 
    public function destroy($id)
    {
        $product = Product::findOrFail($id);
        $product->delete();

        return response()->json([
            'message' => 'Đã chuyển sản phẩm vào thùng rác.'
        ], 200);
    }

    public function trashed(Request $request): AnonymousResourceCollection
    {
        $query = Product::onlyTrashed()
            ->with(['category', 'brand'])
            ->orderByDesc('deleted_at');

        $this->applyFilters($query, $request);

        return AdminProductResource::collection($query->paginate(12));
    }

    public function restore($id)
    {
        $product = Product::onlyTrashed()->findOrFail($id);
        $product->restore();

        return response()->json([
            'message' => 'Khôi phục sản phẩm thành công.',
            'data'    => new AdminProductResource($product)
        ], 200);
    }

    public function forceDestroy($id)
    {
        $product = Product::onlyTrashed()->findOrFail($id);

        if ($product->orderDetails()->exists()) {
            return response()->json([
                'message' => 'Không thể xóa vĩnh viễn sản phẩm đã phát sinh đơn hàng.',
            ], 409);
        }

        try {
            $product->forceDelete();
        } catch (QueryException $e) {
            if (($e->errorInfo[1] ?? null) === 1451 || $e->getCode() === '23000') {
                return response()->json([
                    'message' => 'Không thể xóa vĩnh viễn sản phẩm do đang có dữ liệu liên quan.',
                ], 409);
            }
            throw $e;
        }

        return response()->json([
            'message' => 'Đã xóa vĩnh viễn sản phẩm khỏi hệ thống.'
        ], 200);
    }
}