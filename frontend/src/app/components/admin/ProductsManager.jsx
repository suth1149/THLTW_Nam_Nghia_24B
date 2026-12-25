'use client';

import { useMemo, useState } from 'react';

const INITIAL_CATEGORIES = [
    { id: 1, name: 'Thời trang' },
    { id: 2, name: 'Phụ kiện' },
    { id: 3, name: 'Điện tử' },
];

const INITIAL_BRANDS = [
    { id: 1, name: 'CloudWear' },
    { id: 2, name: 'UrbanPack' },
    { id: 3, name: 'SoundLab' },
];

const INITIAL_PRODUCTS = [
    {
        id: 101,
        category_id: 1,
        brand_id: 1,
        name: 'Áo khoác gió tối giản',
        slug: 'ao-khoac-gio-toi-gian',
        description: 'Chống gió nhẹ, mặc hằng ngày hoặc đi phượt ngắn.',
        specifications: '{"material":"Polyester 100%","fit":"Regular"}',
        thumbnail: '',
        warranty_months: 6,
        is_featured: true,
        status: 'active',
        created_at: '2026-12-01 09:00:00',
        updated_at: '2026-12-18 14:20:00',
        deleted_at: null,
    },
    {
        id: 102,
        category_id: 2,
        brand_id: 2,
        name: 'Balo canvas chống nước',
        slug: 'balo-canvas-chong-nuoc',
        description: 'Ngăn laptop 15.6 inch, khóa kéo YKK.',
        specifications: '{"capacity":"22L","waterproof":"IPX4"}',
        thumbnail: '',
        warranty_months: 12,
        is_featured: false,
        status: 'draft',
        created_at: '2026-12-05 11:30:00',
        updated_at: '2026-12-19 08:15:00',
        deleted_at: null,
    },
    {
        id: 103,
        category_id: 3,
        brand_id: 3,
        name: 'Tai nghe chụp tai ANC',
        slug: 'tai-nghe-chup-tai-anc',
        description: 'Chống ồn chủ động, pin 35 giờ.',
        specifications: '{"driver":"40mm","bluetooth":"5.3"}',
        thumbnail: '',
        warranty_months: 24,
        is_featured: true,
        status: 'inactive',
        created_at: '2026-11-20 16:00:00',
        updated_at: '2026-12-10 10:00:00',
        deleted_at: '2026-12-17 12:00:00',
    },
];

const EMPTY_FORM = {
    id: null,
    category_id: 1,
    brand_id: 1,
    name: '',
    slug: '',
    description: '',
    specifications: '{}',
    thumbnail: '',
    warranty_months: 12,
    is_featured: false,
    status: 'active',
};

const STATUS_BADGE = {
    active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    draft: 'bg-amber-50 text-amber-800 border-amber-200',
    inactive: 'bg-slate-100 text-slate-700 border-slate-200',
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

function formatSpecs(specs) {
    if (!specs) return '—';
    if (typeof specs === 'string') return specs;
    try {
        return JSON.stringify(specs);
    } catch {
        return '—';
    }
}

export default function ProductsManager({
    initialProducts = INITIAL_PRODUCTS,
    categories = INITIAL_CATEGORIES,
    brands = INITIAL_BRANDS,
    apiBaseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api',
}) {
    const [products, setProducts] = useState(initialProducts);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [showTrashed, setShowTrashed] = useState(false);

    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState(EMPTY_FORM);
    const [specError, setSpecError] = useState('');
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState('');

    const categoryMap = useMemo(
        () => Object.fromEntries(categories.map((c) => [Number(c.id), c.name])),
        [categories]
    );
    const brandMap = useMemo(
        () => Object.fromEntries(brands.map((b) => [Number(b.id), b.name])),
        [brands]
    );

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return products.filter((item) => {
            const isTrashed = Boolean(item.deleted_at);
            if (showTrashed !== isTrashed) return false;
            if (statusFilter !== 'all' && item.status !== statusFilter) return false;
            if (!q) return true;
            return (
                item.name?.toLowerCase().includes(q) ||
                item.slug?.toLowerCase().includes(q) ||
                String(item.id).includes(q)
            );
        });
    }, [products, search, statusFilter, showTrashed]);

    function openCreate() {
        setSpecError('');
        setForm({
            ...EMPTY_FORM,
            category_id: categories[0]?.id ?? 1,
            brand_id: brands[0]?.id ?? 1,
        });
        setModalOpen(true);
    }

    function openEdit(product) {
        setSpecError('');
        setForm({
            id: product.id,
            category_id: product.category_id ?? '',
            brand_id: product.brand_id ?? '',
            name: product.name ?? '',
            slug: product.slug ?? '',
            description: product.description ?? '',
            specifications: formatSpecs(product.specifications),
            thumbnail: product.thumbnail ?? '',
            warranty_months: product.warranty_months ?? 0,
            is_featured: Boolean(product.is_featured),
            status: product.status ?? 'draft',
        });
        setModalOpen(true);
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setSpecError('');
        setNotice('');

        let parsedSpecs = form.specifications;
        if (form.specifications.trim()) {
            try {
                JSON.parse(form.specifications);
            } catch {
                setSpecError('specifications phải là chuỗi JSON hợp lệ (ví dụ: {"ram":"16GB"}).');
                return;
            }
        }

        const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
        const payload = {
            category_id: Number(form.category_id) || null,
            brand_id: Number(form.brand_id) || null,
            name: form.name.trim(),
            slug: (form.slug.trim() || toSlug(form.name)),
            description: form.description.trim(),
            specifications: parsedSpecs,
            thumbnail: form.thumbnail.trim(),
            warranty_months: Number(form.warranty_months) || 0,
            is_featured: Boolean(form.is_featured),
            status: form.status,
        };

        setSaving(true);
        try {
            // Thử gọi Laravel Sanctum API nếu có; vẫn cập nhật UI mượt nếu đang chạy mock
            const isEdit = Boolean(form.id);
            const endpoint = isEdit
                ? `${apiBaseUrl}/admin/products/${form.id}`
                : `${apiBaseUrl}/admin/products`;

            const res = await fetch(endpoint, {
                method: isEdit ? 'PUT' : 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify(payload),
            }).catch(() => null);

            if (res?.ok) {
                const json = await res.json().catch(() => null);
                const saved = json?.data ?? {
                    ...payload,
                    id: form.id,
                    updated_at: now,
                };
                setProducts((prev) =>
                    isEdit
                        ? prev.map((p) => (p.id === form.id ? { ...p, ...saved } : p))
                        : [{ ...saved, id: saved.id ?? Date.now(), created_at: now, deleted_at: null }, ...prev]
                );
                setNotice(isEdit ? 'Đã cập nhật sản phẩm.' : 'Đã tạo sản phẩm mới.');
            } else {
                setProducts((prev) => {
                    if (isEdit) {
                        return prev.map((p) =>
                            p.id === form.id ? { ...p, ...payload, updated_at: now } : p
                        );
                    }
                    const nextId = Math.max(0, ...prev.map((p) => Number(p.id) || 0)) + 1;
                    return [
                        {
                            ...payload,
                            id: nextId,
                            created_at: now,
                            updated_at: now,
                            deleted_at: null,
                        },
                        ...prev,
                    ];
                });
                setNotice('Đã lưu cục bộ (chưa kết nối hoặc API chưa phản hồi).');
            }
            setModalOpen(false);
        } finally {
            setSaving(false);
        }
    }

    async function handleSoftDelete(id) {
        const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
        await fetch(`${apiBaseUrl}/admin/products/${id}`, {
            method: 'DELETE',
            headers: { Accept: 'application/json' },
            credentials: 'include',
        }).catch(() => null);

        setProducts((prev) =>
            prev.map((p) => (p.id === id ? { ...p, deleted_at: now, updated_at: now } : p))
        );
        setNotice(`Đã chuyển sản phẩm #${id} vào thùng rác`);
    }

    async function handleRestore(id) {
        const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
        await fetch(`${apiBaseUrl}/admin/products/${id}/restore`, {
            method: 'POST',
            headers: { Accept: 'application/json' },
            credentials: 'include',
        }).catch(() => null);

        setProducts((prev) =>
            prev.map((p) => (p.id === id ? { ...p, deleted_at: null, updated_at: now } : p))
        );
        setNotice(`Đã khôi phục sản phẩm #${id}.`);
    }

    return (
        <div className="space-y-5 text-[#475569]">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-bold text-[#0F172A]">Quản lý sản phẩm</h1>
                    <p className="text-sm text-[#64748B]">
                        CRUD đầy đủ theo schema `products` (hỗ trợ `specifications`, nổi bật, bảo hành, thùng rác)
                    </p>
                </div>
                <button
                    type="button"
                    onClick={openCreate}
                    className="rounded-xl bg-[#0F172A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E293B]"
                >
                    + Thêm sản phẩm
                </button>
            </div>

            {notice && (
                <div className="rounded-xl border border-[#93C5FD] bg-[#BFDBFE]/50 px-4 py-2.5 text-sm text-[#1E3A8A]">
                    {notice}
                </div>
            )}

            {/* Bộ lọc */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="flex flex-wrap items-center gap-2">
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Tìm theo tên, slug, ID..."
                        className="w-60 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                    />
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                    >
                        <option value="all">Mọi trạng thái</option>
                        <option value="active">active</option>
                        <option value="draft">draft</option>
                        <option value="inactive">inactive</option>
                    </select>
                </div>

                <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1 text-xs font-semibold">
                    <button
                        type="button"
                        onClick={() => setShowTrashed(false)}
                        className={`rounded-lg px-3 py-1.5 ${!showTrashed ? 'bg-[#BFDBFE] text-[#1E3A8A]' : 'text-[#475569]'
                            }`}
                    >
                        Đang hoạt động
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowTrashed(true)}
                        className={`rounded-lg px-3 py-1.5 ${showTrashed ? 'bg-[#BFDBFE] text-[#1E3A8A]' : 'text-[#475569]'
                            }`}
                    >
                        Thùng rác
                    </button>
                </div>
            </div>

            {/* Bảng dữ liệu */}
            <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
                <table className="w-full text-left text-sm">
                    <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
                            <th className="px-4 py-3 font-medium">ID</th>
                            <th className="px-4 py-3 font-medium">Sản phẩm</th>
                            <th className="px-4 py-3 font-medium">Danh mục / Thương hiệu</th>
                            <th className="px-4 py-3 font-medium">Bảo hành</th>
                            <th className="px-4 py-3 font-medium">Nổi bật</th>
                            <th className="px-4 py-3 font-medium">Trạng thái</th>
                            <th className="px-4 py-3 font-medium">Cập nhật</th>
                            <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                        {filtered.length === 0 ? (
                            <tr>
                                <td colSpan={8} className="px-4 py-8 text-center text-[#64748B]">
                                    Không có sản phẩm nào khớp bộ lọc.
                                </td>
                            </tr>
                        ) : (
                            filtered.map((item) => (
                                <tr key={item.id} className="hover:bg-[#F8FAFC]/70">
                                    <td className="px-4 py-3 font-mono text-xs text-[#64748B]">
                                        #{item.id}
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-3">
                                            {item.thumbnail ? (
                                                <img
                                                    src={item.thumbnail}
                                                    alt={item.name}
                                                    className="h-10 w-10 shrink-0 rounded-lg border border-[#E2E8F0] object-cover"
                                                />
                                            ) : (
                                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-semibold text-[#64748B]">
                                                    IMG
                                                </div>
                                            )}
                                            <div className="min-w-0">
                                                <p className="truncate font-semibold text-[#0F172A]">
                                                    {item.name}
                                                </p>
                                                <p className="truncate text-xs text-[#64748B]">
                                                    /{item.slug}
                                                </p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-xs">
                                        <p className="font-medium text-[#0F172A]">
                                            {categoryMap[Number(item.category_id)] ??
                                                `Cat #${item.category_id}`}
                                        </p>
                                        <p className="text-[#64748B]">
                                            {brandMap[Number(item.brand_id)] ??
                                                `Brand #${item.brand_id}`}
                                        </p>
                                    </td>
                                    <td className="px-4 py-3 text-xs">
                                        {item.warranty_months ?? 0} tháng
                                    </td>
                                    <td className="px-4 py-3 text-xs">
                                        {item.is_featured ? (
                                            <span className="rounded-full bg-[#BFDBFE] px-2 py-0.5 font-semibold text-[#1E3A8A]">
                                                Featured
                                            </span>
                                        ) : (
                                            <span className="text-[#94A3B8]">—</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3">
                                        <span
                                            className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[item.status] || STATUS_BADGE.draft
                                                }`}
                                        >
                                            {item.status}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-xs text-[#64748B]">
                                        {item.deleted_at
                                            ? `Xóa: ${item.deleted_at}`
                                            : item.updated_at || item.created_at || '—'}
                                    </td>
                                    <td className="px-4 py-3 text-right text-xs">
                                        <div className="inline-flex items-center gap-2">
                                            {!item.deleted_at ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(item)}
                                                        className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                                                    >
                                                        <i className="fa-solid fa-pen-to-square"></i>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSoftDelete(item.id)}
                                                        className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100"
                                                    >
                                                        Xóa
                                                    </button>
                                                </>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => handleRestore(item.id)}
                                                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 hover:bg-emerald-100"
                                                >
                                                    Khôi phục
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Modal Thêm / Sửa */}
            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
                    <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-lg font-bold text-[#0F172A]">
                                {form.id ? `Chỉnh sửa sản phẩm #${form.id}` : 'Thêm sản phẩm mới'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                className="rounded-lg px-2 py-1 text-sm text-[#64748B] hover:bg-[#F8FAFC]"
                            >
                                Đóng
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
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
                                                slug: prev.id ? prev.slug : toSlug(name),
                                            }));
                                        }}
                                        className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                                        Slug (`slug`)
                                    </label>
                                    <input
                                        type="text"
                                        value={form.slug}
                                        onChange={(e) =>
                                            setForm((prev) => ({ ...prev, slug: e.target.value }))
                                        }
                                        className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                                        Danh mục (`category_id`)
                                    </label>
                                    <select
                                        value={form.category_id}
                                        onChange={(e) =>
                                            setForm((prev) => ({
                                                ...prev,
                                                category_id: e.target.value,
                                            }))
                                        }
                                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
                                    >
                                        {categories.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.name} (#{c.id})
                                            </option>
                                        ))}
                                    </select>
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
                                        {brands.map((b) => (
                                            <option key={b.id} value={b.id}>
                                                {b.name} (#{b.id})
                                            </option>
                                        ))}
                                    </select>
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
                                            setForm((prev) => ({
                                                ...prev,
                                                warranty_months: e.target.value,
                                            }))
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
                                        <option value="active">active</option>
                                        <option value="draft">draft</option>
                                        <option value="inactive">inactive</option>
                                    </select>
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
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                                    Mô tả (`description`)
                                </label>
                                <textarea
                                    rows={2}
                                    value={form.description}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            description: e.target.value,
                                        }))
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
                                        setForm((prev) => ({
                                            ...prev,
                                            specifications: e.target.value,
                                        }))
                                    }
                                    className="w-full rounded-xl border border-[#E2E8F0] font-mono text-xs text-[#0F172A]"
                                />
                                {specError && (
                                    <p className="mt-1 text-xs text-rose-600">{specError}</p>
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
                                Sản phẩm nổi bật (`is_featured`)
                            </label>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-medium text-[#475569]"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="rounded-xl bg-[#0F172A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60"
                                >
                                    {saving ? 'Đang lưu...' : 'Lưu sản phẩm'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}