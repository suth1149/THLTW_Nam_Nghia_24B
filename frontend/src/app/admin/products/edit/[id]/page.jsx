'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import ProductForm from '@/app/components/admin/ProductForm';

const API_BASE_URL =
    process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api';

export default function EditProductPage() {
    const params = useParams();
    const id = params?.id;

    const [product, setProduct] = useState(null);
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);

    useEffect(() => {
        if (!id) return;
        let active = true;

        async function loadProduct() {
            setLoading(true);
            try {
                const res = await fetch(`${API_BASE_URL}/admin/products/${id}`, {
                    headers: { Accept: 'application/json' },
                    credentials: 'include',
                    cache: 'no-store',
                });
                if (!res.ok) throw new Error('Not found');
                const json = await res.json();
                if (active) setProduct(json?.data ?? json);
            } catch {
                if (active) setNotFound(true);
            } finally {
                if (active) setLoading(false);
            }
        }

        loadProduct();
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
                        Cập nhật thông tin, bảo hành và `specifications`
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

            {!loading && notFound && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
                    Không lấy được dữ liệu từ API cho sản phẩm #{id}. Kiểm tra endpoint{' '}
                    <code className="font-mono">/admin/products/{id}</code> hoặc kết nối backend.
                </div>
            )}

            {!loading && product && (
                <ProductForm mode="edit" initialData={product} />
            )}
        </div>
    );
}