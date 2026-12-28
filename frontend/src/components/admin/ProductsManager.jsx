'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { adminFetch, fetchAllPages } from '@/lib/adminApi';

const STATUS_BADGE = {
    approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    pending: 'bg-sky-50 text-sky-800 border-sky-200',
    draft: 'bg-amber-50 text-amber-800 border-amber-200',
    rejected: 'bg-rose-50 text-rose-800 border-rose-200',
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
    if (!specs) return '';
    if (typeof specs === 'string') return specs;
    try {
        return JSON.stringify(specs);
    } catch {
        return '';
    }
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

export default function ProductsManager() {
    const router = useRouter();
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [brands, setBrands] = useState([]);
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [showTrashed, setShowTrashed] = useState(false);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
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

    const loadProducts = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams();
            params.set('page', String(page));
            const endpoint = showTrashed
                ? `/products/trashed?${params.toString()}`
                : `/products?${params.toString()}`;

            const res = await adminFetch(endpoint, { method: 'GET' });
            setProducts(Array.isArray(res?.data) ? res.data : []);
            setMeta({
                current_page: Number(res?.meta?.current_page || 1),
                last_page: Number(res?.meta?.last_page || 1),
                total: Number(res?.meta?.total || 0),
            });
        } catch (err) {
            if (handleApiError(err)) return;
            setError(err?.message || 'Không thể tải danh sách sản phẩm.');
            setProducts([]);
        } finally {
            setLoading(false);
        }
    }, [page, showTrashed, handleApiError]);

    const loadOptions = useCallback(async () => {
        try {
            const [catRoots, allBrands] = await Promise.all([
                fetchAllPages('/categories'),
                fetchAllPages('/brands'),
            ]);
            setCategories(flattenCategories(catRoots));
            setBrands(allBrands);
        } catch (err) {
            handleApiError(err);
        }
    }, [handleApiError]);

    useEffect(() => {
        loadOptions();
    }, [loadOptions]);

    useEffect(() => {
        loadProducts();
    }, [loadProducts]);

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
            if (statusFilter !== 'all' && item.status !== statusFilter) return false;
            if (!q) return true;
            return (
                item.name?.toLowerCase().includes(q) ||
                item.slug?.toLowerCase().includes(q) ||
                String(item.id).includes(q)
            );
        });
    }, [products, search, statusFilter]);

    function openCreate() {
        setSpecError('');
        setFormErrors({});
        setFormErrorMessage('');
        setForm({
            ...EMPTY_FORM,
            category_id: categories[0]?.id ?? '',
            brand_id: '',
        });
        setModalOpen(true);
    }

    function openEdit(product) {
        setSpecError('');
        setFormErrors({});
        setFormErrorMessage('');
        setForm({
            id: product.id,
            category_id: product.category?.id ?? product.category_id ?? '',
            brand_id: product.brand?.id ?? product.brand_id ?? '',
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
        setFormErrors({});
        setFormErrorMessage('');
        setNotice('');

        if (form.specifications.trim()) {
            try {
                JSON.parse(form.specifications);
            } catch {
                setSpecError('specifications phải là chuỗi JSON hợp lệ (ví dụ: {"ram":"16GB"}).');
                return;
            }
        }

        const isEdit = Boolean(form.id);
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
            const endpoint = isEdit ? `/products/${form.id}` : '/products';
            await adminFetch(endpoint, {
                method: isEdit ? 'PUT' : 'POST',
                body: JSON.stringify(payload),
            });

            setNotice(isEdit ? 'Đã cập nhật sản phẩm.' : 'Đã tạo sản phẩm mới.');
            setModalOpen(false);
            await loadProducts();
        } catch (err) {
            if (handleApiError(err)) return;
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

    async function handleSoftDelete(id) {
        setNotice('');
        setBusyId(id);
        try {
            const res = await adminFetch(`/products/${id}`, { method: 'DELETE' });
            setNotice(res?.message || `Đã chuyển sản phẩm #${id} vào thùng rác`);
            await loadProducts();
        } catch (err) {
            if (handleApiError(err)) return;
            setNotice(err?.message || 'Không thể xóa sản phẩm.');
        } finally {
            setBusyId(null);
        }
    }

    async function handleRestore(id) {
        setNotice('');
        setBusyId(id);
        try {
            await adminFetch(`/products/${id}/restore`, { method: 'POST' });
            setNotice(`Đã khôi phục sản phẩm #${id}.`);
            await loadProducts();
        } catch (err) {
            if (handleApiError(err)) return;
            setNotice(err?.message || 'Không thể khôi phục sản phẩm.');
        } finally {
            setBusyId(null);
        }
    }

    async function handleForceDelete(id) {
        if (!window.confirm(`Xóa vĩnh viễn sản phẩm #${id}? Hành động này không thể hoàn tác.`)) {
            return;
        }
        setNotice('');
        setBusyId(id);
        try {
            const res = await adminFetch(`/products/${id}/force`, { method: 'DELETE' });
            setNotice(res?.message || `Đã xóa vĩnh viễn sản phẩm #${id}.`);
            await loadProducts();
        } catch (err) {
            if (handleApiError(err)) return;
            setNotice(err?.message || 'Không thể xóa vĩnh viễn sản phẩm.');
        } finally {
            setBusyId(null);
        }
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
                <Link
                    href="/admin/products/create"
                    className="rounded-xl bg-[#0F172A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E293B]"
                >
                    + Thêm sản phẩm
                </Link>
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
                        <option value="approved">approved</option>
                        <option value="pending">pending</option>
                        <option value="draft">draft</option>
                        <option value="rejected">rejected</option>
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
                        onClick={loadProducts}
                        className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                        Thử lại
                    </button>
                </div>
            )}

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
                            <th className="px-4 py-3 font-medium">Ngày tạo</th>
                            <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                        {loading ? (
                            <tr>
                                <td colSpan={8} className="px-4 py-8 text-center text-[#64748B]">
                                    Đang tải...
                                </td>
                            </tr>
                        ) : filtered.length === 0 ? (
                            <tr>
                                <td colSpan={8} className="px-4 py-8 text-center text-[#64748B]">
                                    Không có sản phẩm nào khớp bộ lọc.
                                </td>
                            </tr>
                        ) : (
                            filtered.map((item) => {
                                const catName =
                                    item.category?.name ??
                                    categoryMap[Number(item.category_id)] ??
                                    '—';
                                const brandName =
                                    item.brand?.name ??
                                    (item.brand_id ? brandMap[Number(item.brand_id)] : null) ??
                                    'Không có thương hiệu';
                                return (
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
                                            <p className="font-medium text-[#0F172A]">{catName}</p>
                                            <p className="text-[#64748B]">{brandName}</p>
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
                                                className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                                    STATUS_BADGE[item.status] || STATUS_BADGE.draft
                                                }`}
                                            >
                                                {item.status}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-xs text-[#64748B]">
                                            {item.created_at || '—'}
                                        </td>
                                        <td className="px-4 py-3 text-right text-xs">
                                            <div className="inline-flex items-center gap-2">
                                                {!showTrashed ? (
                                                    <>
                                                        <Link
                                                            href={`/admin/products/${item.id}/edit`}
                                                            className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                                                        >
                                                            <i className="fa-solid fa-pen-to-square"></i>
                                                        </Link>
                                                        <button
                                                            type="button"
                                                            disabled={busyId === item.id}
                                                            onClick={() => handleSoftDelete(item.id)}
                                                            className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                                        >
                                                            Xóa
                                                        </button>
                                                    </>
                                                ) : (
                                                    <>
                                                        <button
                                                            type="button"
                                                            disabled={busyId === item.id}
                                                            onClick={() => handleRestore(item.id)}
                                                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                                                        >
                                                            Khôi phục
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={busyId === item.id}
                                                            onClick={() => handleForceDelete(item.id)}
                                                            className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                                        >
                                                            Xóa vĩnh viễn
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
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

        </div>
    );
}
