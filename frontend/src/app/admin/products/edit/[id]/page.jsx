'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import ProductForm from '@/app/components/admin/ProductForm';
import { productService } from '@/services/productService';
import { getErrorMessage } from '@/lib/axios';

export default function EditProductPage() {
    const params = useParams();
    const id = params?.id;

    const [product, setProduct] = useState(null);
    const [catalog, setCatalog] = useState({ categories: [], brands: [] });
    const [loading, setLoading] = useState(true);
    const [errorState, setErrorState] = useState(null); // { status, message }

    useEffect(() => {
        if (!id) return;
        let active = true;

        async function loadData() {
            setLoading(true);
            setErrorState(null);
            try {
                const [item, options] = await Promise.all([
                    productService.getById(id),
                    productService.getCatalogOptions().catch(() => ({
                        categories: [],
                        brands: [],
                    })),
                ]);
                if (!active) return;
                if (!item) {
                    setErrorState({
                        status: 404,
                        message: `Không tìm thấy sản phẩm #${id}.`,
                    });
                    return;
                }
                setProduct(item);
                setCatalog({
                    categories: options.categories ?? [],
                    brands: options.brands ?? [],
                });
            } catch (err) {
                if (!active) return;
                const status = err?.response?.status ?? null;
                setErrorState({
                    status,
                    message: getErrorMessage(err),
                });
            } finally {
                if (active) setLoading(false);
            }
        }

        loadData();
        return () => {
            active = false;
        };
    }, [id]);

    return (
        <div className="space-y-5">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-xl font-bold text-[#0F172A]">
                        Chỉnh sửa sản phẩm #{id}
                    </h1>
                    <p className="text-sm text-[#64748B]">
                        Cập nhật thông tin, bảo hành và specifications
                    </p>
                </div>
                <Link
                    href="/admin/products"
                    className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                    Quay lại danh sách
                </Link>
            </div>

            {loading && (
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-sm text-[#64748B]">
                    Đang tải dữ liệu sản phẩm #{id}...
                </div>
            )}

            {!loading && errorState && (
                <div
                    className={`rounded-2xl border p-6 text-sm ${errorState.status === 401
                            ? 'border-rose-200 bg-rose-50 text-rose-800'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                        }`}
                >
                    {errorState.status === 401 ? (
                        <div className="space-y-2">
                            <p>{errorState.message}</p>
                            <Link
                                href="/admin/login"
                                className="inline-block font-semibold underline"
                            >
                                Đăng nhập lại trang quản trị
                            </Link>
                        </div>
                    ) : errorState.status === 404 ? (
                        <p>{errorState.message}</p>
                    ) : (
                        <p>
                            Không lấy được dữ liệu sản phẩm #{id}: {errorState.message}
                        </p>
                    )}
                </div>
            )}

            {!loading && !errorState && product && (
                <ProductForm
                    mode="edit"
                    initialData={product}
                    categories={catalog.categories}
                    brands={catalog.brands}
                />
            )}
        </div>
    );
}