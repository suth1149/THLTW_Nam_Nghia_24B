'use client';

import { useMemo, useState } from 'react';

const INITIAL_CATEGORIES = [
    {
        id: 1,
        parent_id: null,
        name: 'Nhạc cụ dây',
        slug: 'nhac-cu-day',
        icon: 'fa-solid fa-guitar',
        status: 'active',
        created_at: '2026-12-01 08:30:00',
        updated_at: '2026-12-15 10:00:00',
        deleted_at: null,
    },
    {
        id: 2,
        parent_id: 1,
        name: 'Guitar Acoustic',
        slug: 'guitar-acoustic',
        icon: 'fa-solid fa-music',
        status: 'active',
        created_at: '2026-12-02 09:15:00',
        updated_at: '2026-12-16 14:20:00',
        deleted_at: null,
    },
    {
        id: 3,
        parent_id: null,
        name: 'Phụ kiện âm thanh',
        slug: 'phu-kien-am-thanh',
        icon: 'fa-solid fa-sliders',
        status: 'draft',
        created_at: '2026-12-05 11:00:00',
        updated_at: '2026-12-18 16:45:00',
        deleted_at: null,
    },
    {
        id: 4,
        parent_id: 1,
        name: 'Ukulele cũ',
        slug: 'ukulele-cu',
        icon: 'fa-solid fa-compact-disc',
        status: 'inactive',
        created_at: '2026-11-10 07:00:00',
        updated_at: '2026-12-01 09:00:00',
        deleted_at: '2026-12-12 08:00:00',
    },
];

const EMPTY_FORM = {
    id: null,
    parent_id: '',
    name: '',
    slug: '',
    icon: 'fa-solid fa-folder',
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

function nowSql() {
    return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

export default function CategoriesManager({
    initialCategories = INITIAL_CATEGORIES,
    apiBaseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api',
}) {
    const [categories, setCategories] = useState(initialCategories);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [parentFilter, setParentFilter] = useState('all');
    const [showTrashed, setShowTrashed] = useState(false);

    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState('');

    const nameById = useMemo(
        () => Object.fromEntries(categories.map((c) => [Number(c.id), c.name])),
        [categories]
    );

    const parentOptions = useMemo(
        () => categories.filter((c) => !c.deleted_at && c.id !== form.id),
        [categories, form.id]
    );

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return categories.filter((item) => {
            const isTrashed = Boolean(item.deleted_at);
            if (showTrashed !== isTrashed) return false;
            if (statusFilter !== 'all' && item.status !== statusFilter) return false;
            if (parentFilter === 'root' && item.parent_id !== null) return false;
            if (
                parentFilter !== 'all' &&
                parentFilter !== 'root' &&
                Number(item.parent_id) !== Number(parentFilter)
            ) {
                return false;
            }
            if (!q) return true;
            return (
                item.name?.toLowerCase().includes(q) ||
                item.slug?.toLowerCase().includes(q) ||
                String(item.id).includes(q)
            );
        });
    }, [categories, search, statusFilter, parentFilter, showTrashed]);

    function openCreate() {
        setForm(EMPTY_FORM);
        setModalOpen(true);
    }

    function openEdit(cat) {
        setForm({
            id: cat.id,
            parent_id: cat.parent_id ?? '',
            name: cat.name ?? '',
            slug: cat.slug ?? '',
            icon: cat.icon ?? '',
            status: cat.status ?? 'draft',
        });
        setModalOpen(true);
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setNotice('');

        const timestamp = nowSql();
        const payload = {
            parent_id: form.parent_id === '' ? null : Number(form.parent_id),
            name: form.name.trim(),
            slug: form.slug.trim() || toSlug(form.name),
            icon: form.icon.trim(),
            status: form.status,
        };

        setSaving(true);
        try {
            const isEdit = Boolean(form.id);
            const url = isEdit
                ? `${apiBaseUrl}/admin/categories/${form.id}`
                : `${apiBaseUrl}/admin/categories`;

            const res = await fetch(url, {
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
                const saved = json?.data ?? { ...payload, id: form.id, updated_at: timestamp };
                setCategories((prev) =>
                    isEdit
                        ? prev.map((c) => (c.id === form.id ? { ...c, ...saved } : c))
                        : [
                            {
                                ...saved,
                                id: saved.id ?? Date.now(),
                                created_at: saved.created_at ?? timestamp,
                                updated_at: saved.updated_at ?? timestamp,
                                deleted_at: null,
                            },
                            ...prev,
                        ]
                );
                setNotice(isEdit ? 'Đã cập nhật danh mục.' : 'Đã thêm danh mục mới.');
            } else {
                setCategories((prev) => {
                    if (isEdit) {
                        return prev.map((c) =>
                            c.id === form.id ? { ...c, ...payload, updated_at: timestamp } : c
                        );
                    }
                    const nextId = Math.max(0, ...prev.map((c) => Number(c.id) || 0)) + 1;
                    return [
                        {
                            ...payload,
                            id: nextId,
                            created_at: timestamp,
                            updated_at: timestamp,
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
        const timestamp = nowSql();
        await fetch(`${apiBaseUrl}/admin/categories/${id}`, {
            method: 'DELETE',
            headers: { Accept: 'application/json' },
            credentials: 'include',
        }).catch(() => null);

        setCategories((prev) =>
            prev.map((c) =>
                c.id === id ? { ...c, deleted_at: timestamp, updated_at: timestamp } : c
            )
        );
        setNotice(`Đã chuyển danh mục #${id} vào thùng rác.`);
    }

    async function handleRestore(id) {
        const timestamp = nowSql();
        await fetch(`${apiBaseUrl}/admin/categories/${id}/restore`, {
            method: 'POST',
            headers: { Accept: 'application/json' },
            credentials: 'include',
        }).catch(() => null);

        setCategories((prev) =>
            prev.map((c) =>
                c.id === id ? { ...c, deleted_at: null, updated_at: timestamp } : c
            )
        );
        setNotice(`Đã khôi phục danh mục #${id}.`);
    }

    return (
        <div className="space-y-5 text-[#475569]">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-bold text-[#0F172A]">Quản lý danh mục</h1>
                    <p className="text-sm text-[#64748B]">
                        Cây danh mục đa cấp (`parent_id`), icon, trạng thái và soft delete (`deleted_at`)
                    </p>
                </div>
                <button
                    type="button"
                    onClick={openCreate}
                    className="rounded-xl bg-[#0F172A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E293B]"
                >
                    + Thêm danh mục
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
                        placeholder="Tìm tên, slug, ID..."
                        className="w-56 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                    />
                    <select
                        value={parentFilter}
                        onChange={(e) => setParentFilter(e.target.value)}
                        className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                    >
                        <option value="all">Mọi cấp danh mục</option>
                        <option value="root">Danh mục gốc (parent_id = null)</option>
                        {categories
                            .filter((c) => !c.deleted_at && c.parent_id === null)
                            .map((c) => (
                                <option key={c.id} value={c.id}>
                                    Con của: {c.name}
                                </option>
                            ))}
                    </select>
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

            {/* Bảng */}
            <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
                <table className="w-full text-left text-sm">
                    <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
                            <th className="px-4 py-3 font-medium">ID</th>
                            <th className="px-4 py-3 font-medium">Icon</th>
                            <th className="px-4 py-3 font-medium">Tên / Slug</th>
                            <th className="px-4 py-3 font-medium">Danh mục cha</th>
                            <th className="px-4 py-3 font-medium">Trạng thái</th>
                            <th className="px-4 py-3 font-medium">Thời gian</th>
                            <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                        {filtered.length === 0 ? (
                            <tr>
                                <td colSpan={7} className="px-4 py-8 text-center text-[#64748B]">
                                    Không có danh mục nào phù hợp.
                                </td>
                            </tr>
                        ) : (
                            filtered.map((cat) => (
                                <tr key={cat.id} className="hover:bg-[#F8FAFC]/70">
                                    <td className="px-4 py-3 font-mono text-xs text-[#64748B]">
                                        #{cat.id}
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]">
                                            {cat.icon ? (
                                                <i className={cat.icon} aria-hidden="true" />
                                            ) : (
                                                <span className="text-[10px] text-[#94A3B8]">—</span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <p className="font-semibold text-[#0F172A]">{cat.name}</p>
                                        <p className="text-xs text-[#64748B]">/{cat.slug}</p>
                                    </td>
                                    <td className="px-4 py-3 text-xs">
                                        {cat.parent_id ? (
                                            <span className="rounded-md bg-[#F8FAFC] px-2 py-1 font-medium text-[#0F172A] ring-1 ring-[#E2E8F0]">
                                                {nameById[Number(cat.parent_id)] ?? `#${cat.parent_id}`}
                                            </span>
                                        ) : (
                                            <span className="text-[#94A3B8]">Gốc (null)</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3">
                                        <span
                                            className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[cat.status] || STATUS_BADGE.draft
                                                }`}
                                        >
                                            {cat.status}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-xs text-[#64748B]">
                                        {cat.deleted_at ? (
                                            <span className="text-rose-700">Xóa: {cat.deleted_at}</span>
                                        ) : (
                                            <>
                                                <p>Sửa: {cat.updated_at || '—'}</p>
                                                <p>Tạo: {cat.created_at || '—'}</p>
                                            </>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-right text-xs">
                                        <div className="inline-flex items-center gap-2">
                                            {!cat.deleted_at ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(cat)}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                                                    >
                                                        <i className="fa-solid fa-pen-to-square" aria-hidden="true" />
                                                        <span>Sửa</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSoftDelete(cat.id)}
                                                        className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100"
                                                    >
                                                        Xóa
                                                    </button>
                                                </>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => handleRestore(cat.id)}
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
                    <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-lg font-bold text-[#0F172A]">
                                {form.id ? `Sửa danh mục #${form.id}` : 'Thêm danh mục mới'}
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
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                                    Tên danh mục (`name`) *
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

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                                        Danh mục cha (`parent_id`)
                                    </label>
                                    <select
                                        value={form.parent_id}
                                        onChange={(e) =>
                                            setForm((prev) => ({ ...prev, parent_id: e.target.value }))
                                        }
                                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
                                    >
                                        <option value="">— Không có (Danh mục gốc) —</option>
                                        {parentOptions.map((opt) => (
                                            <option key={opt.id} value={opt.id}>
                                                {opt.name} (#{opt.id})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                                        Icon class (`icon`)
                                    </label>
                                    <input
                                        type="text"
                                        value={form.icon}
                                        onChange={(e) =>
                                            setForm((prev) => ({ ...prev, icon: e.target.value }))
                                        }
                                        placeholder="fa-solid fa-guitar"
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
                                    {saving ? 'Đang lưu...' : 'Lưu danh mục'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}