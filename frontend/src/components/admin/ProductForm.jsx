'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toSlug, formatSpecs } from '@/lib/format.js';
import { productService } from '@/services/productService';
import { getErrorMessage, getFieldErrors } from '@/lib/axios';


export default function ProductForm({
    mode = 'create',
    initialData = null,
    categories = [],
    brands = [],
}) {
    const router = useRouter();
    const isEdit = mode === 'edit' && initialData?.id != null;

    const [form, setForm] = useState({
        category_id: initialData?.category_id ?? categories[0]?.id ?? '',
        brand_id: initialData?.brand_id ?? brands[0]?.id ?? '',
        name: initialData?.name ?? '',
        slug: initialData?.slug ?? '',
        description: initialData?.description ?? '',
        specifications: formatSpecs(initialData?.specifications),
        thumbnail: initialData?.thumbnail ?? '',
        warranty_months: initialData?.warranty_months ?? 12,
        is_featured: Boolean(initialData?.is_featured),
        status: initialData?.status ?? 'draft',
    });

    const [fieldErrors, setFieldErrors] = useState({});
    const [specError, setSpecError] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const [saving, setSaving] = useState(false);

    async function handleSubmit(e) {
        e.preventDefault();
        setFieldErrors({});
        setSpecError('');
        setErrorMsg('');

        if (form.specifications.trim()) {
            try {
                JSON.parse(form.specifications);
            } catch {
                setSpecError('specifications phải là chuỗi JSON hợp lệ (ví dụ: {"ram":"16GB"}).');
                return;
            }
        }

        const payload = {
            category_id: form.category_id ? Number(form.category_id) : null,
            brand_id: form.brand_id ? Number(form.brand_id) : null,
            name: form.name.trim(),
            slug: form.slug.trim() || toSlug(form.name),
            description: form.description.trim(),
            specifications: form.specifications.trim() || null,
            thumbnail: form.thumbnail.trim(),
            warranty_months: Number(form.warranty_months) || 0,
            is_featured: Boolean(form.is_featured),
            status: form.status,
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
            router.refresh();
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
        <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 text-[#475569]"
        >
            {errorMsg && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
                    {errorMsg}
                </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                        Tên sản phẩm (name) *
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
                        Slug (slug)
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
                        Danh mục (category_id)
                    </label>
                    <select
                        value={form.category_id}
                        onChange={(e) =>
                            setForm((prev) => ({ ...prev, category_id: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
                    >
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
                        Thương hiệu (brand_id)
                    </label>
                    <select
                        value={form.brand_id}
                        onChange={(e) =>
                            setForm((prev) => ({ ...prev, brand_id: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
                    >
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
                        Bảo hành (warranty_months)
                    </label>
                    <input
                        type="number"
                        min={0}
                        value={form.warranty_months}
                        onChange={(e) =>
                            setForm((prev) => ({
                                ...prev,
                                warranty_months: e.target.value,
                            }))
                        }
                        className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                    />
                    {fieldErrors.warranty_months && (
                        <p className="mt-1 text-xs text-rose-600">{fieldErrors.warranty_months}</p>
                    )}
                </div>

                <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                        Trạng thái (status)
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
                    Ảnh đại diện (thumbnail URL)
                </label>
                <input
                    type="text"
                    value={form.thumbnail}
                    onChange={(e) =>
                        setForm((prev) => ({ ...prev, thumbnail: e.target.value }))
                    }
                    placeholder="https://..."
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                />
                {fieldErrors.thumbnail && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.thumbnail}</p>
                )}
            </div>

            <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                    Mô tả (description)
                </label>
                <textarea
                    rows={2}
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
                    Thông số kỹ thuật (specifications — JSON)
                </label>
                <textarea
                    rows={4}
                    value={form.specifications}
                    onChange={(e) =>
                        setForm((prev) => ({ ...prev, specifications: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#E2E8F0] p-3 font-mono text-xs text-[#0F172A]"
                />
                {(specError || fieldErrors.specifications) && (
                    <p className="mt-1 text-xs text-rose-600">
                        {specError || fieldErrors.specifications}
                    </p>
                )}
            </div>

            <label className="inline-flex items-center gap-2 text-sm font-medium text-[#0F172A]">
                <input
                    type="checkbox"
                    checked={form.is_featured}
                    onChange={(e) =>
                        setForm((prev) => ({
                            ...prev,
                            is_featured: e.target.checked,
                        }))
                    }
                    className="h-4 w-4 rounded border-[#CBD5E1]"
                />
                Sản phẩm nổi bật (is_featured)
            </label>

            <div className="flex justify-end gap-2 pt-2">
                <button
                    type="button"
                    onClick={() => router.push('/admin/products')}
                    className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-medium text-[#475569] hover:bg-[#F8FAFC]"
                >
                    Hủy
                </button>
                <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-[#0F172A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60"
                >
                    {saving
                        ? 'Đang lưu...'
                        : isEdit
                            ? 'Cập nhật sản phẩm'
                            : 'Tạo sản phẩm'}
                </button>
            </div>
        </form>
    );
}