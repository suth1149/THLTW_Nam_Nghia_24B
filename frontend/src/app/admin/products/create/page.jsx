'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import ProductForm from '@/app/components/admin/ProductForm';
import { productService } from '@/services/productService';

export default function CreateProductPage() {
    const [catalog, setCatalog] = useState({ categories: [], brands: [] });
    const [loadingCatalog, setLoadingCatalog] = useState(true);

    useEffect(() => {
        let active = true;

        async function loadCatalog() {
            try {
                const data = await productService.getCatalogOptions();
                if (active) {
                    setCatalog({
                        categories: data.categories ?? [],
                        brands: data.brands ?? [],
                    });
                }
            } catch {
                if (active) {
                    setCatalog({ categories: [], brands: [] });
                }
            } finally {
                if (active) {
                    setLoadingCatalog(false);
                }
            }
        }

        loadCatalog();
        return () => {
            active = false;
        };
    }, []);

    return (
        <div className="space-y-5">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-xl font-bold text-[#0F172A]">Thêm sản phẩm mới</h1>
                    <p className="text-sm text-[#64748B]">
                        Tạo bản ghi mới theo schema products
                    </p>
                </div>
                <Link
                    href="/admin/products"
                    className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                    Quay lại danh sách
                </Link>
            </div>

            {loadingCatalog ? (
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-sm text-[#64748B]">
                    Đang tải danh mục và thương hiệu...
                </div>
            ) : (
                <ProductForm
                    mode="create"
                    categories={catalog.categories}
                    brands={catalog.brands}
                />
            )}
        </div>
    );
}