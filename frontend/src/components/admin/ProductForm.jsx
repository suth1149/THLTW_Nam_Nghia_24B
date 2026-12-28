'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { adminFetch, fetchAllPages } from '@/lib/adminApi';

// Giả định shop_id mặc định khi thêm mới sản phẩm
const DEFAULT_SHOP_ID = 1;

const EMPTY_FORM = {
    category_id: '',
    brand_id: '',
    name: '',
    slug: '',
    description: '',
    specifications: '',
    thumbnail: '',
    warranty_months: 0,
    is_featured: false,
    status: 'draft',
};

function toSlug(text = '') {
    return text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
}

function flattenCategories(items = []) {
    const result = [];
    const walk = (list) => {
        for (const item of list) {
            result.push(item);
            if (Array.isArray(item.children) && item.children.length > 0) {
                walk(item.children);
            }
        }
    };
    walk(items);
    return result;
}

export default function ProductForm({ mode = 'create', productId = null }) {
    const router = useRouter();
    const isEdit = mode === 'edit';

    const [categories, setCategories] = useState([]);
    const [brands, setBrands] = useState([]);
    const [form, setForm] = useState(EMPTY_FORM);
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);
    const [loadError, setLoadError] = useState('');
    const [formErrors, setFormErrors] = useState({});
    const [formErrorMessage, setFormErrorMessage] = useState('');
    const [specError, setSpecError] = useState('');
    const [saving, setSaving] = useState(false);

    const loadData = useCallback(async () => {
        setLoading(true);
        setLoadError('');
        setNotFound(false);
        try {
            const [catRoots, allBrands] = await Promise.all([
                fetchAllPages('/categories'),
                fetchAllPages('/brands'),
            ]);
            const flatCats = flattenCategories(catRoots);
            setCategories(flatCats);
            setBrands(allBrands);

            if (isEdit && productId) {
                const res = await adminFetch(`/products/${productId}`, { method: 'GET' });
                const p = res?.data;
                if (!p) {
                    setNotFound(true);
                    return;
                }
                setForm({
                    category_id: p.category?.id ?? p.category_id ?? '',
                    brand_id: p.brand?.id ?? p.brand_id ?? '',
                    name: p.name ?? '',
                    slug: p.slug ?? '',
                    description: p.description ?? '',
                    specifications:
                        typeof p.specifications === 'string'
                            ? p.specifications
                            : p.specifications
                                ? JSON.stringify(p.specifications)
                                : '',
                    thumbnail: p.thumbnail ?? '',
                    warranty_months: p.warranty_months ?? 0,
                    is_featured: Boolean(p.is_featured),
                    status: p.status ?? 'draft',
                });
            } else {
                setForm((prev) => ({
                    ...prev,
                    category_id: prev.category_id || flatCats[0]?.id || '',
                }));
            }
        } catch (err) {
            if (err?.status === 401) {
                router.push('/admin/login');
                return;
            }
            if (err?.status === 404) {
                setNotFound(true);
                return;
            }
            setLoadError(err?.message || 'Không thể tải dữ liệu sản phẩm.');
        } finally {
            setLoading(false);
        }
    }, [isEdit, productId, router]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    async function handleSubmit(e) {
        e.preventDefault();
        setSpecError('');
        setFormErrors({});
        setFormErrorMessage('');

        if (form.specifications.trim()) {
            try {
                JSON.parse(form.specifications);
            } catch {
                setSpecError('specifications phải là chuỗi JSON hợp lệ (ví dụ: {"ram":"16GB"}).');
                return;
            }
        }

        const payload = {
            ...(isEdit ? {} : { shop_id: DEFAULT_SHOP_ID }),
            category_id: form.category_id ? Number(form.category_id) : null,
            brand_id: form.brand_id ? Number(form.brand_id) : null,
            name: form.name.trim(),
            slug: form.slug.trim() || (isEdit ? '' : toSlug(form.name)),
            description: form.description.trim() || null,
            specifications: form.specifications.trim() || null,
            thumbnail: form.thumbnail.trim() || null,
            warranty_months: Number(form.warranty_months) || 0,
            is_featured: Boolean(form.is_featured),
            status: form.status,
        };

        setSaving(true);
        try {
            const endpoint = isEdit ? `/products/${productId}` : '/products';
            await adminFetch(endpoint, {
                method: isEdit ? 'PUT' : 'POST',
                body: JSON.stringify(payload),
            });
            router.push('/admin/products');
        } catch (err) {
            if (err?.status === 401) {
                router.push('/admin/login');
                return;
            }
            if (err?.status === 422) {
                setFormErrors(err.errors || {});
                setFormErrorMessage(err.message || 'Dữ liệu chưa hợp lệ.');
            } else {
                setFormErrorMessage(err?.message || 'Không thể lưu sản phẩm.');
            }
        } finally {
            setSaving(false);
        }
    }

    if (loading) {
        return (
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-sm text-[#64748B]">
                Đang tải...
            </div>
        );
    }

    if (notFound) {
        return (
            <div className="space-y-4">
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
                    Không tìm thấy sản phẩm.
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

    if (loadError) {
        return (
            <div className="space-y-4">
                <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                    <span>{loadError}</span>
                    <button
                        type="button"
                        onClick={loadData}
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

    return (
        <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm"
        >
            {formErrorMessage && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {formErrorMessage}
                </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                        Tên sản phẩm (`name`) *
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
                    {formErrors.name?.[0] && (
                        <p className="mt-1 text-xs text-rose-600">{formErrors.name[0]}</p>
                    )}
                </div>

                <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                        Slug (`slug`) {isEdit ? '*' : ''}
                    </label>
                    <input
                        required={isEdit}
                        type="text"
                        value={form.slug}
                        onChange={(e) =>
                            setForm((prev) => ({ ...prev, slug: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                    />
                    {formErrors.slug?.[0] && (
                        <p className="mt-1 text-xs text-rose-600">{formErrors.slug[0]}</p>
                    )}
                </div>

                <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                        Danh mục (`category_id`) *
                    </label>
                    <select
                        required
                        value={form.category_id}
                        onChange={(e) =>
                            setForm((prev) => ({ ...prev, category_id: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
                    >
                        <option value="">— Chọn danh mục —</option>
                        {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name} (#{c.id})
                            </option>
                        ))}
                    </select>
                    {formErrors.category_id?.[0] && (
                        <p className="mt-1 text-xs text-rose-600">{formErrors.category_id[0]}</p>
                    )}
                </div>

                <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                        Thương hiệu (`brand_id`)
                    </label>
                    <select
                        value={form.brand_id}
                        onChange={(e) =>
                            setForm((prev) => ({ ...prev, brand_id: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
                    >
                        <option value="">Không có thương hiệu</option>
                        {brands.map((b) => (
                            <option key={b.id} value={b.id}>
                                {b.name} (#{b.id})
                            </option>
                        ))}
                    </select>
                    {formErrors.brand_id?.[0] && (
                        <p className="mt-1 text-xs text-rose-600">{formErrors.brand_id[0]}</p>
                    )}
                </div>

                <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                        Bảo hành (`warranty_months`)
                    </label>
                    <input
                        type="number"
                        min={0}
                        value={form.warranty_months}
                        onChange={(e) =>
                            setForm((prev) => ({ ...prev, warranty_months: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                    />
                </div>

                <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                        Trạng thái (`status`)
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
                    {formErrors.status?.[0] && (
                        <p className="mt-1 text-xs text-rose-600">{formErrors.status[0]}</p>
                    )}
                </div>
            </div>

            <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                    Ảnh đại diện (`thumbnail` URL)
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
                {formErrors.thumbnail?.[0] && (
                    <p className="mt-1 text-xs text-rose-600">{formErrors.thumbnail[0]}</p>
                )}
            </div>

            <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                    Mô tả (`description`)
                </label>
                <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) =>
                        setForm((prev) => ({ ...prev, description: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                />
            </div>

            <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                    Thông số kỹ thuật (`specifications` — JSON)
                </label>
                <textarea
                    rows={3}
                    value={form.specifications}
                    onChange={(e) =>
                        setForm((prev) => ({ ...prev, specifications: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 font-mono text-xs text-[#0F172A]"
                />
                {specError && <p className="mt-1 text-xs text-rose-600">{specError}</p>}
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
                Sản phẩm nổi bật (`is_featured`)
            </label>

            <div className="flex justify-end gap-2 pt-2">
                <Link
                    href="/admin/products"
                    className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-medium text-[#475569] hover:bg-[#F8FAFC]"
                >
                    Hủy
                </Link>
                <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-[#0F172A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60"
                >
                    {saving ? 'Đang lưu...' : 'Lưu sản phẩm'}
                </button>
            </div>
        </form>
    );
}

