'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminFetch } from '@/lib/adminApi';

const EMPTY_FORM = {
    id: null,
    name: '',
    slug: '',
    logo: '',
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

export default function BrandsManager() {
    const router = useRouter();
    const [brands, setBrands] = useState([]);
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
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

    const loadBrands = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams();
            params.set('page', String(page));
            if (!showTrashed && search.trim()) {
                params.set('search', search.trim());
            }

            const endpoint = showTrashed
                ? `/brands/trashed?${params.toString()}`
                : `/brands?${params.toString()}`;

            const res = await adminFetch(endpoint, { method: 'GET' });
            setBrands(Array.isArray(res?.data) ? res.data : []);
            setMeta({
                current_page: Number(res?.meta?.current_page || 1),
                last_page: Number(res?.meta?.last_page || 1),
                total: Number(res?.meta?.total || 0),
            });
        } catch (err) {
            if (handleApiError(err)) return;
            setError(err?.message || 'Không thể tải danh sách thương hiệu.');
            setBrands([]);
        } finally {
            setLoading(false);
        }
    }, [page, search, showTrashed, handleApiError]);

    useEffect(() => {
        loadBrands();
    }, [loadBrands]);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return brands.filter((item) => {
            if (statusFilter !== 'all' && item.status !== statusFilter) return false;
            if (!q) return true;
            return (
                item.name?.toLowerCase().includes(q) ||
                item.slug?.toLowerCase().includes(q) ||
                String(item.id).includes(q)
            );
        });
    }, [brands, search, statusFilter]);

    function openCreate() {
        setForm(EMPTY_FORM);
        setFormErrors({});
        setFormErrorMessage('');
        setModalOpen(true);
    }

    function openEdit(brand) {
        setForm({
            id: brand.id,
            name: brand.name ?? '',
            slug: brand.slug ?? '',
            logo: brand.logo ?? '',
            status: brand.status ?? 'active',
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
            name: form.name.trim(),
            slug: form.slug.trim() || (isEdit ? '' : toSlug(form.name)),
            logo: form.logo.trim() || null,
            status: form.status,
        };

        setSaving(true);
        try {
            const url = isEdit ? `/brands/${form.id}` : '/brands';
            await adminFetch(url, {
                method: isEdit ? 'PUT' : 'POST',
                body: JSON.stringify(payload),
            });

            setNotice(isEdit ? 'Đã cập nhật thương hiệu.' : 'Đã thêm thương hiệu mới.');
            setModalOpen(false);
            await loadBrands();
        } catch (err) {
            if (handleApiError(err)) return;
            if (err?.status === 422) {
                setFormErrors(err.errors || {});
                setFormErrorMessage(err.message || 'Dữ liệu chưa hợp lệ.');
            } else {
                setFormErrorMessage(err?.message || 'Không thể lưu thương hiệu.');
            }
        } finally {
            setSaving(false);
        }
    }

    async function handleSoftDelete(id) {
        setNotice('');
        setBusyId(id);
        try {
            const res = await adminFetch(`/brands/${id}`, { method: 'DELETE' });
            setNotice(res?.message || `Đã chuyển thương hiệu #${id} vào thùng rác.`);
            await loadBrands();
        } catch (err) {
            if (handleApiError(err)) return;
            setNotice(err?.message || 'Không thể xóa thương hiệu.');
        } finally {
            setBusyId(null);
        }
    }

    async function handleRestore(id) {
        setNotice('');
        setBusyId(id);
        try {
            await adminFetch(`/brands/${id}/restore`, { method: 'POST' });
            setNotice(`Đã khôi phục thương hiệu #${id}.`);
            await loadBrands();
        } catch (err) {
            if (handleApiError(err)) return;
            setNotice(err?.message || 'Không thể khôi phục thương hiệu.');
        } finally {
            setBusyId(null);
        }
    }

    async function handleForceDelete(id) {
        if (!window.confirm(`Xóa vĩnh viễn thương hiệu #${id}? Hành động này không thể hoàn tác.`)) {
            return;
        }
        setNotice('');
        setBusyId(id);
        try {
            const res = await adminFetch(`/brands/${id}/force`, { method: 'DELETE' });
            setNotice(res?.message || `Đã xóa vĩnh viễn thương hiệu #${id}.`);
            await loadBrands();
        } catch (err) {
            if (handleApiError(err)) return;
            setNotice(err?.message || 'Không thể xóa vĩnh viễn thương hiệu.');
        } finally {
            setBusyId(null);
        }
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
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                        }}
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
                        onClick={loadBrands}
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
                            <th className="px-4 py-3 font-medium">Logo</th>
                            <th className="px-4 py-3 font-medium">Tên / Slug</th>
                            <th className="px-4 py-3 font-medium">Trạng thái</th>
                            <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                        {loading ? (
                            <tr>
                                <td colSpan={5} className="px-4 py-8 text-center text-[#64748B]">
                                    Đang tải...
                                </td>
                            </tr>
                        ) : filtered.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="px-4 py-8 text-center text-[#64748B]">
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
                                            className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                                STATUS_BADGE[brand.status] || STATUS_BADGE.hidden
                                            }`}
                                        >
                                            {brand.status}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-right text-xs">
                                        <div className="inline-flex items-center gap-2">
                                            {!showTrashed ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        disabled={busyId === brand.id}
                                                        onClick={() => openEdit(brand)}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50"
                                                    >
                                                        <i className="fa-solid fa-pen-to-square" aria-hidden="true" />
                                                        <span>Sửa</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={busyId === brand.id}
                                                        onClick={() => handleSoftDelete(brand.id)}
                                                        className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                                    >
                                                        Xóa
                                                    </button>
                                                </>
                                            ) : (
                                                <>
                                                    <button
                                                        type="button"
                                                        disabled={busyId === brand.id}
                                                        onClick={() => handleRestore(brand.id)}
                                                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                                                    >
                                                        Khôi phục
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={busyId === brand.id}
                                                        onClick={() => handleForceDelete(brand.id)}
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

                        {formErrorMessage && (
                            <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                                {formErrorMessage}
                            </div>
                        )}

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
                                {formErrors.logo?.[0] && (
                                    <p className="mt-1 text-xs text-rose-600">{formErrors.logo[0]}</p>
                                )}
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
