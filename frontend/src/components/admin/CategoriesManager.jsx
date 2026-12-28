'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminFetch, fetchAllPages } from '@/lib/adminApi';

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
    hidden: 'bg-slate-100 text-slate-700 border-slate-200',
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

export default function CategoriesManager() {
    const router = useRouter();
    const [categories, setCategories] = useState([]);
    const [allActiveCategories, setAllActiveCategories] = useState([]);
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [parentFilter, setParentFilter] = useState('all');
    const [showTrashed, setShowTrashed] = useState(false);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState(EMPTY_FORM);
    const [formErrors, setFormErrors] = useState({});
    const [formErrorMessage, setFormErrorMessage] = useState('');
    const [saving, setSaving] = useState(false);
    const [busyId, setBusyId] = useState(null);
    const [notice, setNotice] = useState('');

    const handleApiError = useCallback(
        (err) => {
            if (err?.status === 401) {
                router.push('/admin/login');
                return true;
            }
            return false;
        },
        [router]
    );

    const loadCategories = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams();
            params.set('page', String(page));

            const endpoint = showTrashed
                ? `/categories/trashed?${params.toString()}`
                : `/categories?${params.toString()}`;

            const [res, allRoots] = await Promise.all([
                adminFetch(endpoint, { method: 'GET' }),
                fetchAllPages('/categories').catch(() => []),
            ]);

            const rawList = Array.isArray(res?.data) ? res.data : [];
            setCategories(showTrashed ? rawList : flattenCategories(rawList));
            setAllActiveCategories(flattenCategories(allRoots));
            setMeta({
                current_page: Number(res?.meta?.current_page || 1),
                last_page: Number(res?.meta?.last_page || 1),
                total: Number(res?.meta?.total || 0),
            });
        } catch (err) {
            if (handleApiError(err)) return;
            setError(err?.message || 'Không thể tải danh sách danh mục.');
            setCategories([]);
        } finally {
            setLoading(false);
        }
    }, [page, showTrashed, handleApiError]);

    useEffect(() => {
        loadCategories();
    }, [loadCategories]);

    const nameById = useMemo(
        () => Object.fromEntries(allActiveCategories.map((c) => [Number(c.id), c.name])),
        [allActiveCategories]
    );

    const parentOptions = useMemo(
        () => allActiveCategories.filter((c) => c.id !== form.id),
        [allActiveCategories, form.id]
    );

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return categories.filter((item) => {
            if (statusFilter !== 'all' && item.status !== statusFilter) return false;
            if (!showTrashed) {
                if (parentFilter === 'root' && item.parent_id !== null) return false;
                if (
                    parentFilter !== 'all' &&
                    parentFilter !== 'root' &&
                    Number(item.parent_id) !== Number(parentFilter)
                ) {
                    return false;
                }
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
        setFormErrors({});
        setFormErrorMessage('');
        setModalOpen(true);
    }

    function openEdit(cat) {
        setForm({
            id: cat.id,
            parent_id: cat.parent_id ?? '',
            name: cat.name ?? '',
            slug: cat.slug ?? '',
            icon: cat.icon ?? '',
            status: cat.status ?? 'active',
        });
        setFormErrors({});
        setFormErrorMessage('');
        setModalOpen(true);
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setNotice('');
        setFormErrors({});
        setFormErrorMessage('');

        const isEdit = Boolean(form.id);
        const payload = {
            parent_id: form.parent_id === '' ? null : Number(form.parent_id),
            name: form.name.trim(),
            slug: form.slug.trim() || (isEdit ? '' : toSlug(form.name)),
            icon: form.icon.trim() || null,
            status: form.status,
        };

        setSaving(true);
        try {
            const url = isEdit ? `/categories/${form.id}` : '/categories';
            await adminFetch(url, {
                method: isEdit ? 'PUT' : 'POST',
                body: JSON.stringify(payload),
            });

            setNotice(isEdit ? 'Đã cập nhật danh mục.' : 'Đã thêm danh mục mới.');
            setModalOpen(false);
            await loadCategories();
        } catch (err) {
            if (handleApiError(err)) return;
            if (err?.status === 422) {
                setFormErrors(err.errors || {});
                setFormErrorMessage(err.message || 'Dữ liệu chưa hợp lệ.');
            } else {
                setFormErrorMessage(err?.message || 'Không thể lưu danh mục.');
            }
        } finally {
            setSaving(false);
        }
    }

    async function handleSoftDelete(id) {
        setNotice('');
        setBusyId(id);
        try {
            const res = await adminFetch(`/categories/${id}`, { method: 'DELETE' });
            setNotice(res?.message || `Đã chuyển danh mục #${id} vào thùng rác.`);
            await loadCategories();
        } catch (err) {
            if (handleApiError(err)) return;
            setNotice(err?.message || 'Không thể xóa danh mục.');
        } finally {
            setBusyId(null);
        }
    }

    async function handleRestore(id) {
        setNotice('');
        setBusyId(id);
        try {
            await adminFetch(`/categories/${id}/restore`, { method: 'POST' });
            setNotice(`Đã khôi phục danh mục #${id}.`);
            await loadCategories();
        } catch (err) {
            if (handleApiError(err)) return;
            setNotice(err?.message || 'Không thể khôi phục danh mục.');
        } finally {
            setBusyId(null);
        }
    }

    async function handleForceDelete(id) {
        if (!window.confirm(`Xóa vĩnh viễn danh mục #${id}? Hành động này không thể hoàn tác.`)) {
            return;
        }
        setNotice('');
        setBusyId(id);
        try {
            const res = await adminFetch(`/categories/${id}/force`, { method: 'DELETE' });
            setNotice(res?.message || `Đã xóa vĩnh viễn danh mục #${id}.`);
            await loadCategories();
        } catch (err) {
            if (handleApiError(err)) return;
            setNotice(err?.message || 'Không thể xóa vĩnh viễn danh mục.');
        } finally {
            setBusyId(null);
        }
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
                        {allActiveCategories
                            .filter((c) => c.parent_id === null)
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
                        <option value="hidden">hidden</option>
                    </select>
                </div>

                <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1 text-xs font-semibold">
                    <button
                        type="button"
                        onClick={() => {
                            setShowTrashed(false);
                            setPage(1);
                        }}
                        className={`rounded-lg px-3 py-1.5 ${
                            !showTrashed ? 'bg-[#BFDBFE] text-[#1E3A8A]' : 'text-[#475569]'
                        }`}
                    >
                        Đang hoạt động
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setShowTrashed(true);
                            setPage(1);
                        }}
                        className={`rounded-lg px-3 py-1.5 ${
                            showTrashed ? 'bg-[#BFDBFE] text-[#1E3A8A]' : 'text-[#475569]'
                        }`}
                    >
                        Thùng rác
                    </button>
                </div>
            </div>

            {error && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={loadCategories}
                        className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                        Thử lại
                    </button>
                </div>
            )}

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
                            <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                        {loading ? (
                            <tr>
                                <td colSpan={6} className="px-4 py-8 text-center text-[#64748B]">
                                    Đang tải...
                                </td>
                            </tr>
                        ) : filtered.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-4 py-8 text-center text-[#64748B]">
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
                                            className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                                STATUS_BADGE[cat.status] || STATUS_BADGE.hidden
                                            }`}
                                        >
                                            {cat.status}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-right text-xs">
                                        <div className="inline-flex items-center gap-2">
                                            {!showTrashed ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        disabled={busyId === cat.id}
                                                        onClick={() => openEdit(cat)}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50"
                                                    >
                                                        <i className="fa-solid fa-pen-to-square" aria-hidden="true" />
                                                        <span>Sửa</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={busyId === cat.id}
                                                        onClick={() => handleSoftDelete(cat.id)}
                                                        className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                                    >
                                                        Xóa
                                                    </button>
                                                </>
                                            ) : (
                                                <>
                                                    <button
                                                        type="button"
                                                        disabled={busyId === cat.id}
                                                        onClick={() => handleRestore(cat.id)}
                                                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                                                    >
                                                        Khôi phục
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={busyId === cat.id}
                                                        onClick={() => handleForceDelete(cat.id)}
                                                        className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                                    >
                                                        Xóa vĩnh viễn
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Phân trang */}
            <div className="flex items-center justify-between text-xs text-[#64748B]">
                <span>
                    Trang {meta.current_page} / {meta.last_page} (Tổng: {meta.total})
                </span>
                <div className="inline-flex gap-2">
                    <button
                        type="button"
                        disabled={loading || meta.current_page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50"
                    >
                        Trước
                    </button>
                    <button
                        type="button"
                        disabled={loading || meta.current_page >= meta.last_page}
                        onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
                        className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50"
                    >
                        Sau
                    </button>
                </div>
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

                        {formErrorMessage && (
                            <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                                {formErrorMessage}
                            </div>
                        )}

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
                                {formErrors.name?.[0] && (
                                    <p className="mt-1 text-xs text-rose-600">{formErrors.name[0]}</p>
                                )}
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
                                    {formErrors.slug?.[0] && (
                                        <p className="mt-1 text-xs text-rose-600">{formErrors.slug[0]}</p>
                                    )}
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
                                    {formErrors.parent_id?.[0] && (
                                        <p className="mt-1 text-xs text-rose-600">{formErrors.parent_id[0]}</p>
                                    )}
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
                                    {formErrors.icon?.[0] && (
                                        <p className="mt-1 text-xs text-rose-600">{formErrors.icon[0]}</p>
                                    )}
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
                                        <option value="hidden">hidden</option>
                                    </select>
                                    {formErrors.status?.[0] && (
                                        <p className="mt-1 text-xs text-rose-600">{formErrors.status[0]}</p>
                                    )}
                                </div>
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => setModalOpen(false)}
                                    className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-medium text-[#475569] disabled:opacity-50"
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
