'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toSlug, formatSpecs } from '@/lib/format.js';
import { productService } from '@/services/productService';
import api, { getErrorMessage, getFieldErrors } from '@/lib/axios';

const WARRANTY_OPTIONS = [0, 3, 6, 12, 18, 24, 36];
const BACKEND_ORIGIN = (
    process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api'
).replace(/\/api\/?$/, '');

function resolveImageUrl(path) {
    if (!path || typeof path !== 'string') return '';
    const trimmed = path.trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
        return trimmed;
    }
    if (trimmed.startsWith('/storage/')) {
        return `${BACKEND_ORIGIN}${trimmed}`;
    }
    if (trimmed.startsWith('storage/')) {
        return `${BACKEND_ORIGIN}/${trimmed}`;
    }
    if (trimmed.startsWith('/')) {
        return `${BACKEND_ORIGIN}${trimmed}`;
    }
    return `${BACKEND_ORIGIN}/storage/${trimmed}`;
}

function ImageField({ value, onChange, onUploadStart, onUploadEnd, placeholder = 'https://...' }) {
    const [inputMode, setInputMode] = useState('upload');
    const [uploading, setUploading] = useState(false);
    const [uploadErr, setUploadErr] = useState('');
    const [imgError, setImgError] = useState(false);

    const previewUrl = resolveImageUrl(value);

    async function handleFileChange(e) {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadErr('');
        setImgError(false);
        setUploading(true);
        onUploadStart?.();
        try {
            const fd = new FormData();
            fd.append('image', file);
            const res = await api.post('/admin/upload', fd, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            const path = res?.data?.path || res?.data?.url || '';
            if (path) {
                onChange(path);
            }
        } catch (err) {
            setUploadErr(getErrorMessage(err) || 'Tải ảnh thất bại.');
        } finally {
            setUploading(false);
            onUploadEnd?.();
            e.target.value = '';
        }
    }

    return (
        <div className="flex items-start gap-3">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-medium text-[#94A3B8]">
                {previewUrl && !imgError ? (
                    <img
                        src={previewUrl}
                        alt="Ảnh sản phẩm"
                        onError={() => setImgError(true)}
                        className="h-full w-full object-cover"
                    />
                ) : (
                    <span>Chưa có ảnh</span>
                )}
            </div>

            <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                    {inputMode === 'upload' ? (
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]">
                            <span>{uploading ? 'Đang tải...' : 'Chọn ảnh từ máy'}</span>
                            <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                disabled={uploading}
                                onChange={handleFileChange}
                                className="hidden"
                            />
                        </label>
                    ) : (
                        <input
                            type="text"
                            value={value || ''}
                            onChange={(e) => {
                                setImgError(false);
                                onChange(e.target.value);
                            }}
                            placeholder={placeholder}
                            className="min-w-[200px] flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0F172A]"
                        />
                    )}

                    <button
                        type="button"
                        onClick={() => setInputMode((m) => (m === 'upload' ? 'url' : 'upload'))}
                        className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A]"
                    >
                        {inputMode === 'upload' ? 'Nhập link' : 'Tải từ máy'}
                    </button>

                    {value && (
                        <button
                            type="button"
                            onClick={() => {
                                setImgError(false);
                                onChange('');
                            }}
                            className="rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                        >
                            Xóa
                        </button>
                    )}
                </div>

                {value && (
                    <p className="truncate text-[11px] text-[#64748B]">{value}</p>
                )}

                {uploadErr && <p className="text-xs text-rose-600">{uploadErr}</p>}
            </div>
        </div>
    );
}

export default function ProductForm({
    mode = 'create',
    initialData = null,
    categories = [],
    brands = [],
}) {
    const router = useRouter();
    const isEdit = mode === 'edit';

    const [form, setForm] = useState({
        category_id: initialData?.category_id ?? initialData?.category?.id ?? categories[0]?.id ?? '',
        brand_id: initialData?.brand_id ?? initialData?.brand?.id ?? '',
        name: initialData?.name ?? '',
        slug: initialData?.slug ?? '',
        description: initialData?.description ?? '',
        specifications: formatSpecs(initialData?.specifications),
        thumbnail: initialData?.thumbnail ?? '',
        warranty_months: initialData?.warranty_months ?? 12,
        is_featured: Boolean(initialData?.is_featured),
        status: initialData?.status ?? 'draft',
        images: Array.isArray(initialData?.images)
            ? initialData.images.map((img, idx) =>
                  typeof img === 'string'
                      ? { image_path: img, sort_order: idx }
                      : {
                            id: img.id ?? null,
                            image_path: img.image_path ?? '',
                            sort_order: img.sort_order ?? idx,
                        }
              )
            : [],
        variants: Array.isArray(initialData?.variants)
            ? initialData.variants.map((v) => ({
                  id: v.id ?? null,
                  sku: v.sku ?? '',
                  color: v.color ?? '',
                  size: v.size ?? '',
                  has_eq: Boolean(v.has_eq),
                  price: v.price ?? '',
                  original_price: v.original_price ?? '',
                  stock: v.stock ?? 0,
                  image: v.image ?? '',
              }))
            : [],
    });

    const [fieldErrors, setFieldErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const [uploadingCount, setUploadingCount] = useState(0);
    const [errorMsg, setErrorMsg] = useState('');

    async function handleSubmit(e) {
        e.preventDefault();
        setFieldErrors({});
        setErrorMsg('');

        const payload = {
            category_id: form.category_id ? Number(form.category_id) : null,
            brand_id: form.brand_id ? Number(form.brand_id) : null,
            name: form.name.trim(),
            slug: form.slug.trim() || toSlug(form.name),
            description: form.description.trim() || null,
            specifications: form.specifications.trim() || null,
            thumbnail: (form.thumbnail || '').trim() || null,
            warranty_months: Number(form.warranty_months) || 0,
            is_featured: Boolean(form.is_featured),
            status: form.status,
            images: form.images
                .filter((img) => (img.image_path || '').trim() !== '')
                .map((img, idx) => ({
                    image_path: img.image_path.trim(),
                    sort_order: Number(img.sort_order ?? idx) || 0,
                })),
            variants: form.variants.map((v) => ({
                ...(v.id ? { id: v.id } : {}),
                sku: (v.sku || '').trim() || null,
                color: (v.color || '').trim() || null,
                size: (v.size || '').trim() || null,
                has_eq: Boolean(v.has_eq),
                price: v.price === '' ? '' : Number(v.price),
                original_price:
                    v.original_price === '' || v.original_price === null
                        ? null
                        : Number(v.original_price),
                stock: v.stock === '' ? '' : Number(v.stock),
                image: (v.image || '').trim() || null,
            })),
        };

        setSaving(true);
        try {
            if (isEdit) {
                await productService.update(initialData.id, payload);
                router.push('/admin/products?notice=updated');
            } else {
                await productService.create(payload);
                router.push('/admin/products?notice=created');
            }
        } catch (err) {
            const status = err?.response?.status;
            if (status === 422) {
                setFieldErrors(getFieldErrors(err));
                setErrorMsg(getErrorMessage(err));
            } else {
                setErrorMsg(getErrorMessage(err));
            }
        } finally {
            setSaving(false);
        }
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {errorMsg && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {errorMsg}
                </div>
            )}

            {/* Card 1: Thông tin cơ bản */}
            <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6">
                <h2 className="text-base font-bold text-[#0F172A]">Thông tin cơ bản</h2>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                        <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                            Tên sản phẩm *
                        </label>
                        <input
                            required
                            type="text"
                            value={form.name}
                            onChange={(e) => {
                                const name = e.target.value;
                                setForm((prev) => ({
                                    ...prev,
                                    name,
                                    slug: isEdit ? prev.slug : toSlug(name),
                                }));
                            }}
                            className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                        />
                        {fieldErrors.name && (
                            <p className="mt-1 text-xs text-rose-600">{fieldErrors.name}</p>
                        )}
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                            Slug
                        </label>
                        <input
                            type="text"
                            value={form.slug}
                            onChange={(e) =>
                                setForm((prev) => ({ ...prev, slug: e.target.value }))
                            }
                            className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                        />
                        {fieldErrors.slug && (
                            <p className="mt-1 text-xs text-rose-600">{fieldErrors.slug}</p>
                        )}
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                            Danh mục *
                        </label>
                        <select
                            required
                            value={form.category_id}
                            onChange={(e) =>
                                setForm((prev) => ({ ...prev, category_id: e.target.value }))
                            }
                            className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
                        >
                            <option value="">-- Chọn danh mục --</option>
                            {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name} (#{c.id})
                                </option>
                            ))}
                        </select>
                        {fieldErrors.category_id && (
                            <p className="mt-1 text-xs text-rose-600">{fieldErrors.category_id}</p>
                        )}
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                            Thương hiệu
                        </label>
                        <select
                            value={form.brand_id}
                            onChange={(e) =>
                                setForm((prev) => ({ ...prev, brand_id: e.target.value }))
                            }
                            className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
                        >
                            <option value="">-- Không có thương hiệu --</option>
                            {brands.map((b) => (
                                <option key={b.id} value={b.id}>
                                    {b.name} (#{b.id})
                                </option>
                            ))}
                        </select>
                        {fieldErrors.brand_id && (
                            <p className="mt-1 text-xs text-rose-600">{fieldErrors.brand_id}</p>
                        )}
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                            Bảo hành
                        </label>
                        <select
                            value={form.warranty_months}
                            onChange={(e) =>
                                setForm((prev) => ({
                                    ...prev,
                                    warranty_months: Number(e.target.value),
                                }))
                            }
                            className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
                        >
                            {!WARRANTY_OPTIONS.includes(Number(form.warranty_months)) && (
                                <option value={form.warranty_months}>
                                    {form.warranty_months} tháng
                                </option>
                            )}
                            {WARRANTY_OPTIONS.map((m) => (
                                <option key={m} value={m}>
                                    {m === 0 ? 'Không bảo hành' : `${m} tháng`}
                                </option>
                            ))}
                        </select>
                        {fieldErrors.warranty_months && (
                            <p className="mt-1 text-xs text-rose-600">{fieldErrors.warranty_months}</p>
                        )}
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                            Trạng thái
                        </label>
                        <select
                            value={form.status}
                            onChange={(e) =>
                                setForm((prev) => ({ ...prev, status: e.target.value }))
                            }
                            className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
                        >
                            <option value="approved">approved</option>
                            <option value="pending">pending</option>
                            <option value="draft">draft</option>
                            <option value="rejected">rejected</option>
                        </select>
                        {fieldErrors.status && (
                            <p className="mt-1 text-xs text-rose-600">{fieldErrors.status}</p>
                        )}
                    </div>
                </div>

                <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                        Mô tả
                    </label>
                    <textarea
                        rows={3}
                        value={form.description}
                        onChange={(e) =>
                            setForm((prev) => ({ ...prev, description: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                    />
                    {fieldErrors.description && (
                        <p className="mt-1 text-xs text-rose-600">{fieldErrors.description}</p>
                    )}
                </div>

                <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                        Thông số kỹ thuật
                    </label>
                    <textarea
                        rows={4}
                        value={form.specifications}
                        onChange={(e) =>
                            setForm((prev) => ({ ...prev, specifications: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#E2E8F0] p-3 font-mono text-xs text-[#0F172A]"
                    />
                    {fieldErrors.specifications && (
                        <p className="mt-1 text-xs text-rose-600">{fieldErrors.specifications}</p>
                    )}
                </div>

                <label className="inline-flex items-center gap-2 text-sm font-medium text-[#0F172A]">
                    <input
                        type="checkbox"
                        checked={form.is_featured}
                        onChange={(e) =>
                            setForm((prev) => ({ ...prev, is_featured: e.target.checked }))
                        }
                        className="h-4 w-4 rounded border-[#CBD5E1]"
                    />
                    Sản phẩm nổi bật
                </label>
            </section>

            {/* Card 2: Ảnh đại diện & Hình ảnh phụ */}
            <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6">
                <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#0F172A]">
                        Ảnh đại diện & Hình ảnh phụ
                    </h2>
                    <button
                        type="button"
                        onClick={() =>
                            setForm((prev) => ({
                                ...prev,
                                images: [
                                    ...prev.images,
                                    { image_path: '', sort_order: prev.images.length },
                                ],
                            }))
                        }
                        className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#E2E8F0]/50"
                    >
                        + Thêm ảnh phụ
                    </button>
                </div>

                <div>
                    <label className="mb-2 block text-xs font-semibold text-[#0F172A]">
                        Ảnh đại diện
                    </label>
                    <ImageField
                        value={form.thumbnail}
                        onChange={(val) => setForm((prev) => ({ ...prev, thumbnail: val }))}
                        onUploadStart={() => setUploadingCount((c) => c + 1)}
                        onUploadEnd={() => setUploadingCount((c) => Math.max(0, c - 1))}
                    />
                    {fieldErrors.thumbnail && (
                        <p className="mt-1 text-xs text-rose-600">{fieldErrors.thumbnail}</p>
                    )}
                </div>

                <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
                    <label className="block text-xs font-semibold text-[#0F172A]">
                        Hình ảnh phụ
                    </label>
                    {form.images.length === 0 ? (
                        <p className="text-xs text-[#64748B]">Chưa có ảnh phụ nào.</p>
                    ) : (
                        <div className="space-y-3">
                            {form.images.map((img, idx) => (
                                <div
                                    key={idx}
                                    className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                                >
                                    <div className="flex-1">
                                        <ImageField
                                            value={img.image_path}
                                            onChange={(val) =>
                                                setForm((prev) => ({
                                                    ...prev,
                                                    images: prev.images.map((item, i) =>
                                                        i === idx ? { ...item, image_path: val } : item
                                                    ),
                                                }))
                                            }
                                            onUploadStart={() => setUploadingCount((c) => c + 1)}
                                            onUploadEnd={() => setUploadingCount((c) => Math.max(0, c - 1))}
                                        />
                                        {fieldErrors[`images.${idx}.image_path`] && (
                                            <p className="mt-1 text-xs text-rose-600">
                                                {fieldErrors[`images.${idx}.image_path`]}
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <div>
                                            <label className="mb-1 block text-[11px] font-medium text-[#64748B]">
                                                Thứ tự
                                            </label>
                                            <input
                                                type="number"
                                                min={0}
                                                value={img.sort_order}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    setForm((prev) => ({
                                                        ...prev,
                                                        images: prev.images.map((item, i) =>
                                                            i === idx ? { ...item, sort_order: val } : item
                                                        ),
                                                    }));
                                                }}
                                                className="w-20 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setForm((prev) => ({
                                                    ...prev,
                                                    images: prev.images.filter((_, i) => i !== idx),
                                                }))
                                            }
                                            className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                                        >
                                            Xóa
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </section>

            {/* Card 3: Biến thể sản phẩm */}
            <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6">
                <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#0F172A]">Biến thể sản phẩm</h2>
                    <button
                        type="button"
                        onClick={() =>
                            setForm((prev) => ({
                                ...prev,
                                variants: [
                                    ...prev.variants,
                                    {
                                        id: null,
                                        sku: '',
                                        color: '',
                                        size: '',
                                        has_eq: false,
                                        price: '',
                                        original_price: '',
                                        stock: 0,
                                        image: '',
                                    },
                                ],
                            }))
                        }
                        className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#E2E8F0]/50"
                    >
                        + Thêm biến thể
                    </button>
                </div>

                {form.variants.length === 0 ? (
                    <p className="text-xs text-[#64748B]">Chưa có biến thể nào.</p>
                ) : (
                    <div className="space-y-4">
                        {form.variants.map((v, idx) => (
                            <div
                                key={idx}
                                className="space-y-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-[#0F172A]">
                                        Biến thể #{idx + 1} {v.id ? `(ID: ${v.id})` : '(Mới)'}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setForm((prev) => ({
                                                ...prev,
                                                variants: prev.variants.filter((_, i) => i !== idx),
                                            }))
                                        }
                                        className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                                    >
                                        Xóa biến thể
                                    </button>
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                    <div>
                                        <label className="mb-1 block text-xs font-medium text-[#0F172A]">
                                            SKU
                                        </label>
                                        <input
                                            type="text"
                                            value={v.sku}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setForm((prev) => ({
                                                    ...prev,
                                                    variants: prev.variants.map((item, i) =>
                                                        i === idx ? { ...item, sku: val } : item
                                                    ),
                                                }));
                                            }}
                                            className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0F172A]"
                                        />
                                        {fieldErrors[`variants.${idx}.sku`] && (
                                            <p className="mt-1 text-[11px] text-rose-600">
                                                {fieldErrors[`variants.${idx}.sku`]}
                                            </p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="mb-1 block text-xs font-medium text-[#0F172A]">
                                            Màu sắc
                                        </label>
                                        <input
                                            type="text"
                                            value={v.color}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setForm((prev) => ({
                                                    ...prev,
                                                    variants: prev.variants.map((item, i) =>
                                                        i === idx ? { ...item, color: val } : item
                                                    ),
                                                }));
                                            }}
                                            className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0F172A]"
                                        />
                                    </div>

                                    <div>
                                        <label className="mb-1 block text-xs font-medium text-[#0F172A]">
                                            Kích thước
                                        </label>
                                        <input
                                            type="text"
                                            value={v.size}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setForm((prev) => ({
                                                    ...prev,
                                                    variants: prev.variants.map((item, i) =>
                                                        i === idx ? { ...item, size: val } : item
                                                    ),
                                                }));
                                            }}
                                            className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0F172A]"
                                        />
                                    </div>

                                    <div>
                                        <label className="mb-1 block text-xs font-medium text-[#0F172A]">
                                            Giá bán *
                                        </label>
                                        <input
                                            required
                                            type="number"
                                            min={0}
                                            value={v.price}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setForm((prev) => ({
                                                    ...prev,
                                                    variants: prev.variants.map((item, i) =>
                                                        i === idx ? { ...item, price: val } : item
                                                    ),
                                                }));
                                            }}
                                            className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0F172A]"
                                        />
                                        {fieldErrors[`variants.${idx}.price`] && (
                                            <p className="mt-1 text-[11px] text-rose-600">
                                                {fieldErrors[`variants.${idx}.price`]}
                                            </p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="mb-1 block text-xs font-medium text-[#0F172A]">
                                            Giá gốc
                                        </label>
                                        <input
                                            type="number"
                                            min={0}
                                            value={v.original_price}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setForm((prev) => ({
                                                    ...prev,
                                                    variants: prev.variants.map((item, i) =>
                                                        i === idx ? { ...item, original_price: val } : item
                                                    ),
                                                }));
                                            }}
                                            className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0F172A]"
                                        />
                                    </div>

                                    <div>
                                        <label className="mb-1 block text-xs font-medium text-[#0F172A]">
                                            Tồn kho *
                                        </label>
                                        <input
                                            required
                                            type="number"
                                            min={0}
                                            value={v.stock}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setForm((prev) => ({
                                                    ...prev,
                                                    variants: prev.variants.map((item, i) =>
                                                        i === idx ? { ...item, stock: val } : item
                                                    ),
                                                }));
                                            }}
                                            className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0F172A]"
                                        />
                                        {fieldErrors[`variants.${idx}.stock`] && (
                                            <p className="mt-1 text-[11px] text-rose-600">
                                                {fieldErrors[`variants.${idx}.stock`]}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-4">
                                    <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0F172A]">
                                        <input
                                            type="checkbox"
                                            checked={Boolean(v.has_eq)}
                                            onChange={(e) => {
                                                const checked = e.target.checked;
                                                setForm((prev) => ({
                                                    ...prev,
                                                    variants: prev.variants.map((item, i) =>
                                                        i === idx ? { ...item, has_eq: checked } : item
                                                    ),
                                                }));
                                            }}
                                            className="h-4 w-4 rounded border-[#CBD5E1]"
                                        />
                                        Có EQ
                                    </label>
                                </div>

                                <div>
                                    <label className="mb-2 block text-xs font-medium text-[#0F172A]">
                                        Ảnh biến thể
                                    </label>
                                    <ImageField
                                        value={v.image}
                                        placeholder="https://..."
                                        onChange={(val) =>
                                            setForm((prev) => ({
                                                ...prev,
                                                variants: prev.variants.map((item, i) =>
                                                    i === idx ? { ...item, image: val } : item
                                                ),
                                            }))
                                        }
                                        onUploadStart={() => setUploadingCount((c) => c + 1)}
                                        onUploadEnd={() => setUploadingCount((c) => Math.max(0, c - 1))}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            <div className="flex justify-end gap-2">
                <button
                    type="button"
                    onClick={() => router.push('/admin/products')}
                    className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#475569] hover:bg-[#F8FAFC]"
                >
                    Hủy
                </button>
                <button
                    type="submit"
                    disabled={saving || uploadingCount > 0}
                    className="rounded-xl bg-[#0F172A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60"
                >
                    {uploadingCount > 0
                        ? 'Đang tải ảnh...'
                        : saving
                            ? 'Đang lưu...'
                            : isEdit
                                ? 'Cập nhật sản phẩm'
                                : 'Tạo sản phẩm'}
                </button>
            </div>
        </form>
    );
}
