'use client';

import { useMemo, useState } from 'react';

const INITIAL_BRANDS = [
    {
        id: 1,
        name: 'CloudWear',
        slug: 'cloudwear',
        logo: '',
        status: 'active',
        created_at: '2026-12-01 08:30:00',
        updated_at: '2026-12-15 10:00:00',
        deleted_at: null,
    },
    {
        id: 2,
        name: 'UrbanPack',
        slug: 'urbanpack',
        logo: '',
        status: 'active',
        created_at: '2026-12-03 09:15:00',
        updated_at: '2026-12-17 14:20:00',
        deleted_at: null,
    },
    {
        id: 3,
        name: 'SoundLab',
        slug: 'soundlab',
        logo: '',
        status: 'draft',
        created_at: '2026-12-08 11:00:00',
        updated_at: '2026-12-19 16:45:00',
        deleted_at: null,
    },
    {
        id: 4,
        name: 'LegacyGear',
        slug: 'legacygear',
        logo: '',
        status: 'inactive',
        created_at: '2026-11-10 07:00:00',
        updated_at: '2026-12-01 09:00:00',
        deleted_at: '2026-12-12 08:00:00',
    },
];

const EMPTY_FORM = {
    id: null,
    name: '',
    slug: '',
    logo: '',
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

export default function BrandsManager({
    initialBrands = INITIAL_BRANDS,
    apiBaseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api',
}) {
    const [brands, setBrands] = useState(initialBrands);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [showTrashed, setShowTrashed] = useState(false);

    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState('');

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return brands.filter((item) => {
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
    }, [brands, search, statusFilter, showTrashed]);

    function openCreate() {
        setForm(EMPTY_FORM);
        setModalOpen(true);
    }

    function openEdit(brand) {
        setForm({
            id: brand.id,
            name: brand.name ?? '',
            slug: brand.slug ?? '',
            logo: brand.logo ?? '',
            status: brand.status ?? 'draft',
        });
        setModalOpen(true);
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setNotice('');

        const timestamp = nowSql();
        const payload = {
            name: form.name.trim(),
            slug: form.slug.trim() || toSlug(form.name),
            logo: form.logo.trim(),
            status: form.status,
        };

        setSaving(true);
        try {
            const isEdit = Boolean(form.id);
            const url = isEdit
                ? `${apiBaseUrl}/admin/brands/${form.id}`
                : `${apiBaseUrl}/admin/brands`;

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
                setBrands((prev) =>
                    isEdit
                        ? prev.map((b) => (b.id === form.id ? { ...b, ...saved } : b))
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
                setNotice(isEdit ? 'Đã cập nhật thương hiệu.' : 'Đã thêm thương hiệu mới.');
            } else {
                setBrands((prev) => {
                    if (isEdit) {
                        return prev.map((b) =>
                            b.id === form.id ? { ...b, ...payload, updated_at: timestamp } : b
                        );
                    }
                    const nextId = Math.max(0, ...prev.map((b) => Number(b.id) || 0)) + 1;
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
        await fetch(`${apiBaseUrl}/admin/brands/${id}`, {
            method: 'DELETE',
            headers: { Accept: 'application/json' },
            credentials: 'include',
        }).catch(() => null);

        setBrands((prev) =>
            prev.map((b) =>
                b.id === id ? { ...b, deleted_at: timestamp, updated_at: timestamp } : b
            )
        );
        setNotice(`Đã chuyển thương hiệu #${id} vào thùng rác.`);
    }

    async function handleRestore(id) {
        const timestamp = nowSql();
        await fetch(`${apiBaseUrl}/admin/brands/${id}/restore`, {
            method: 'POST',
            headers: { Accept: 'application/json' },
            credentials: 'include',
        }).catch(() => null);

        setBrands((prev) =>
            prev.map((b) =>
                b.id === id ? { ...b, deleted_at: null, updated_at: timestamp } : b
            )
        );
        setNotice(`Đã khôi phục thương hiệu #${id}.`);
    }

    return (
        <div className="space-y-5 text-[#475569]">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-bold text-[#0F172A]">Quản lý thương hiệu</h1>
                    <p className="text-sm text-[#64748B]">
                        CRUD thương hiệu (`name`, `slug`, `logo`, `status`) và soft delete (`deleted_at`)
                    </p>
                </div>
                <button
                    type="button"
                    onClick={openCreate}
                    className="rounded-xl bg-[#0F172A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E293B]"
                >
                    + Thêm thương hiệu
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
                            <th className="px-4 py-3 font-medium">Logo</th>
                            <th className="px-4 py-3 font-medium">Tên / Slug</th>
                            <th className="px-4 py-3 font-medium">Trạng thái</th>
                            <th className="px-4 py-3 font-medium">Thời gian</th>
                            <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                        {filtered.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-4 py-8 text-center text-[#64748B]">
                                    Không có thương hiệu nào phù hợp.
                                </td>
                            </tr>
                        ) : (
                            filtered.map((brand) => (
                                <tr key={brand.id} className="hover:bg-[#F8FAFC]/70">
                                    <td className="px-4 py-3 font-mono text-xs text-[#64748B]">
                                        #{brand.id}
                                    </td>
                                    <td className="px-4 py-3">
                                        {brand.logo ? (
                                            <img
                                                src={brand.logo}
                                                alt={brand.name}
                                                className="h-9 w-9 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] object-contain p-1"
                                            />
                                        ) : (
                                            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-semibold text-[#64748B]">
                                                LOGO
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-4 py-3">
                                        <p className="font-semibold text-[#0F172A]">{brand.name}</p>
                                        <p className="text-xs text-[#64748B]">/{brand.slug}</p>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span
                                            className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[brand.status] || STATUS_BADGE.draft
                                                }`}
                                        >
                                            {brand.status}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-xs text-[#64748B]">
                                        {brand.deleted_at ? (
                                            <span className="text-rose-700">Xóa: {brand.deleted_at}</span>
                                        ) : (
                                            <>
                                                <p>Sửa: {brand.updated_at || '—'}</p>
                                                <p>Tạo: {brand.created_at || '—'}</p>
                                            </>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-right text-xs">
                                        <div className="inline-flex items-center gap-2">
                                            {!brand.deleted_at ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(brand)}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                                                    >
                                                        <i className="fa-solid fa-pen-to-square" aria-hidden="true" />
                                                        <span>Sửa</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSoftDelete(brand.id)}
                                                        className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100"
                                                    >
                                                        Xóa
                                                    </button>
                                                </>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => handleRestore(brand.id)}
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
                                {form.id ? `Sửa thương hiệu #${form.id}` : 'Thêm thương hiệu mới'}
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
                                    Tên thương hiệu (`name`) *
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
                                    URL Logo (`logo`)
                                </label>
                                <input
                                    type="text"
                                    value={form.logo}
                                    onChange={(e) =>
                                        setForm((prev) => ({ ...prev, logo: e.target.value }))
                                    }
                                    placeholder="https://..."
                                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                                />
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
                                    {saving ? 'Đang lưu...' : 'Lưu thương hiệu'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}