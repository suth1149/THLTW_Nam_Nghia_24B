'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { productService } from '@/services/productService';
import { getErrorMessage } from '@/lib/axios';

const BACKEND_ORIGIN = (
    process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api'
).replace(/\/api\/?$/, '');

function resolveImageUrl(path) {
    if (!path || typeof path !== 'string') return '';
    const trimmed = path.trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) return trimmed;
    if (trimmed.startsWith('/storage/')) return `${BACKEND_ORIGIN}${trimmed}`;
    if (trimmed.startsWith('storage/')) return `${BACKEND_ORIGIN}/${trimmed}`;
    if (trimmed.startsWith('/')) return `${BACKEND_ORIGIN}${trimmed}`;
    return `${BACKEND_ORIGIN}/storage/${trimmed}`;
}

function formatMoney(amount) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
    }).format(Number(amount || 0));
}

const STATUS_BADGE = {
    approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    pending: 'bg-sky-50 text-sky-800 border-sky-200',
    draft: 'bg-amber-50 text-amber-800 border-amber-200',
    rejected: 'bg-rose-50 text-rose-800 border-rose-200',
};

function SafeImage({ src, alt, className = '', fallbackText = 'IMG' }) {
    const [err, setErr] = useState(false);
    const url = resolveImageUrl(src);

    if (!url || err) {
        return (
            <div
                className={`flex items-center justify-center border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#94A3B8] ${className}`}
            >
                {fallbackText}
            </div>
        );
    }

    return (
        <img
            src={url}
            alt={alt || 'Ảnh sản phẩm'}
            onError={() => setErr(true)}
            className={`object-cover ${className}`}
        />
    );
}

export default function AdminProductDetailPage() {
    const params = useParams();
    const id = params?.id;

    const [product, setProduct] = useState(null);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState('');
    const [selectedImg, setSelectedImg] = useState('');

    const loadProduct = useCallback(async () => {
        if (!id) return;
        setLoading(true);
        setErrorMsg('');
        try {
            const data = await productService.getById(id);
            setProduct(data);
        } catch (err) {
            setErrorMsg(getErrorMessage(err) || 'Không thể tải thông tin sản phẩm.');
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        loadProduct();
    }, [loadProduct]);

    const gallery = useMemo(() => {
        if (!product) return [];
        const list = [];
        if (product.thumbnail) {
            list.push(product.thumbnail);
        }
        if (Array.isArray(product.images)) {
            const sorted = [...product.images].sort(
                (a, b) => Number(a?.sort_order ?? 0) - Number(b?.sort_order ?? 0)
            );
            for (const img of sorted) {
                const path = typeof img === 'string' ? img : img?.image_path;
                if (path && !list.includes(path)) {
                    list.push(path);
                }
            }
        }
        return list;
    }, [product]);

    const activeImage = selectedImg || gallery[0] || '';

    if (loading) {
        return (
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-sm text-[#64748B]">
                Đang tải chi tiết sản phẩm...
            </div>
        );
    }

    if (errorMsg || !product) {
        return (
            <div className="space-y-4">
                <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                    <span>{errorMsg || 'Không tìm thấy sản phẩm.'}</span>
                    <button
                        type="button"
                        onClick={loadProduct}
                        className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                        Thử lại
                    </button>
                </div>
                <Link
                    href="/admin/products"
                    className="inline-block rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#0F172A]"
                >
                    ← Quay lại danh sách
                </Link>
            </div>
        );
    }

    const variants = Array.isArray(product.variants) ? product.variants : [];

    return (
        <div className="space-y-6 text-[#475569]">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-bold text-[#0F172A]">{product.name}</h1>
                    <p className="text-sm text-[#64748B]">/{product.slug}</p>
                </div>
                <div className="flex items-center gap-2">
                    <Link
                        href="/admin/products"
                        className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                        ← Quay lại
                    </Link>
                    <Link
                        href={`/admin/products/edit/${product.id}`}
                        className="rounded-xl bg-[#0F172A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E293B]"
                    >
                        Chỉnh sửa
                    </Link>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {/* Gallery */}
                <section className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5">
                    <SafeImage
                        src={activeImage}
                        alt={product.name}
                        className="h-64 w-full rounded-xl border border-[#E2E8F0]"
                        fallbackText="Chưa có ảnh"
                    />
                    {gallery.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            {gallery.map((imgPath, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setSelectedImg(imgPath)}
                                    className={`overflow-hidden rounded-lg border-2 ${
                                        activeImage === imgPath
                                            ? 'border-[#0F172A]'
                                            : 'border-transparent'
                                    }`}
                                >
                                    <SafeImage
                                        src={imgPath}
                                        alt={`${product.name} ${idx + 1}`}
                                        className="h-14 w-14 rounded-md"
                                    />
                                </button>
                            ))}
                        </div>
                    )}
                </section>

                {/* Thông tin cơ bản */}
                <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 lg:col-span-2">
                    <h2 className="text-base font-bold text-[#0F172A]">Thông tin sản phẩm</h2>
                    <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                        <p>
                            Danh mục:{' '}
                            <span className="font-semibold text-[#0F172A]">
                                {product.category?.name || '—'}
                            </span>
                        </p>
                        <p>
                            Thương hiệu:{' '}
                            <span className="font-semibold text-[#0F172A]">
                                {product.brand?.name || '—'}
                            </span>
                        </p>
                        <p>
                            Bảo hành:{' '}
                            <span className="font-semibold text-[#0F172A]">
                                {product.warranty_months
                                    ? `${product.warranty_months} tháng`
                                    : 'Không bảo hành'}
                            </span>
                        </p>
                        <p>
                            Nổi bật:{' '}
                            <span className="font-semibold text-[#0F172A]">
                                {product.is_featured ? 'Có' : 'Không'}
                            </span>
                        </p>
                        <p>
                            Trạng thái:{' '}
                            <span
                                className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                    STATUS_BADGE[product.status] || STATUS_BADGE.draft
                                }`}
                            >
                                {product.status}
                            </span>
                        </p>
                        <p>
                            Cập nhật:{' '}
                            <span className="font-medium text-[#0F172A]">
                                {product.updated_at || product.created_at || '—'}
                            </span>
                        </p>
                    </div>

                    {product.description && (
                        <div className="border-t border-[#E2E8F0] pt-3 text-sm">
                            <p className="mb-1 font-semibold text-[#0F172A]">Mô tả</p>
                            <p className="whitespace-pre-line text-[#475569]">
                                {product.description}
                            </p>
                        </div>
                    )}

                    {product.specifications && (
                        <div className="border-t border-[#E2E8F0] pt-3 text-sm">
                            <p className="mb-1 font-semibold text-[#0F172A]">Thông số kỹ thuật</p>
                            <pre className="overflow-x-auto rounded-xl bg-[#F8FAFC] p-3 font-mono text-xs text-[#0F172A]">
                                {typeof product.specifications === 'string'
                                    ? product.specifications
                                    : JSON.stringify(product.specifications, null, 2)}
                            </pre>
                        </div>
                    )}
                </section>
            </div>

            {/* Bảng biến thể */}
            <section className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
                <div className="border-b border-[#E2E8F0] px-6 py-4">
                    <h2 className="text-base font-bold text-[#0F172A]">
                        Biến thể sản phẩm ({variants.length})
                    </h2>
                </div>
                <table className="w-full text-left text-sm">
                    <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
                            <th className="px-4 py-3 font-medium">Ảnh</th>
                            <th className="px-4 py-3 font-medium">SKU</th>
                            <th className="px-4 py-3 font-medium">Màu sắc</th>
                            <th className="px-4 py-3 font-medium">Kích thước</th>
                            <th className="px-4 py-3 font-medium">EQ</th>
                            <th className="px-4 py-3 font-medium">Giá bán</th>
                            <th className="px-4 py-3 font-medium">Giá gốc</th>
                            <th className="px-4 py-3 font-medium">Tồn kho</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                        {variants.length === 0 ? (
                            <tr>
                                <td colSpan={8} className="px-4 py-6 text-center text-[#64748B]">
                                    Sản phẩm chưa có biến thể nào.
                                </td>
                            </tr>
                        ) : (
                            variants.map((v) => (
                                <tr key={v.id}>
                                    <td className="px-4 py-3">
                                        <SafeImage
                                            src={v.image}
                                            alt={v.sku || product.name}
                                            className="h-10 w-10 rounded-lg border border-[#E2E8F0]"
                                        />
                                    </td>
                                    <td className="px-4 py-3 font-mono text-xs text-[#0F172A]">
                                        {v.sku || '—'}
                                    </td>
                                    <td className="px-4 py-3 text-xs">{v.color || '—'}</td>
                                    <td className="px-4 py-3 text-xs">{v.size || '—'}</td>
                                    <td className="px-4 py-3 text-xs">
                                        {v.has_eq ? 'Có' : 'Không'}
                                    </td>
                                    <td className="px-4 py-3 font-semibold text-[#0F172A]">
                                        {formatMoney(v.price)}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-[#64748B]">
                                        {v.original_price ? formatMoney(v.original_price) : '—'}
                                    </td>
                                    <td className="px-4 py-3 text-xs font-medium text-[#0F172A]">
                                        {v.stock ?? 0}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </section>
        </div>
    );
}

