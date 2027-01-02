'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import TrashToggle from '@/components/admin/TrashToggle';
import { productService } from '@/services/productService';
import { getErrorMessage } from '@/lib/axios';

const STATUS_BADGE = {
    active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    draft: 'bg-amber-50 text-amber-800 border-amber-200',
    inactive: 'bg-slate-100 text-slate-700 border-slate-200',
};

const NOTICE_MESSAGES = {
    created: 'Đã tạo sản phẩm mới thành công.',
    updated: 'Đã cập nhật sản phẩm thành công.',
};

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

function ProductThumb({ src, alt }) {
    const [err, setErr] = useState(false);
    const url = resolveImageUrl(src);

    if (!url || err) {
        return (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-semibold text-[#94A3B8]">
                IMG
            </div>
        );
    }

    return (
        <img
            src={url}
            alt={alt || 'Sản phẩm'}
            onError={() => setErr(true)}
            className="h-10 w-10 shrink-0 rounded-lg border border-[#E2E8F0] object-cover"
        />
    );
}

function formatDateTimeCell(value) {
    if (!value) return { date: '—', time: '' };
    const [date = '—', time = ''] = String(value).split(' ');
    return { date, time: time.slice(0, 5) };
}

function ProductsPageContent() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const [products, setProducts] = useState([]);
    const [activeCount, setActiveCount] = useState(0);
    const [trashedCount, setTrashedCount] = useState(0);
    const [categories, setCategories] = useState([]);
    const [brands, setBrands] = useState([]);

    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [showTrashed, setShowTrashed] = useState(false);
    const [page, setPage] = useState(1);
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });

    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState(null);
    const [confirmDeleteItem, setConfirmDeleteItem] = useState(null);
    const [notice, setNotice] = useState('');
    const [errorMsg, setErrorMsg] = useState('');

    // Đọc ?notice= sau khi redirect từ create / edit rồi dọn query
    useEffect(() => {
        const key = searchParams.get('notice');
        if (!key) return;
        setNotice(NOTICE_MESSAGES[key] || '');
        router.replace('/admin/products', { scroll: false });
    }, [searchParams, router]);

    // Tải danh mục & thương hiệu 1 lần
    useEffect(() => {
        let active = true;
        productService
            .getCatalogOptions()
            .then((data) => {
                if (!active) return;
                setCategories(data.categories ?? []);
                setBrands(data.brands ?? []);
            })
            .catch(() => {
                // Giữ mảng rỗng nếu API catalog chưa sẵn sàng
            });
        return () => {
            active = false;
        };
    }, []);

    const fetchProducts = useCallback(async () => {
        setLoading(true);
        setErrorMsg('');
        try {
            const params = {
                page,
                ...(search.trim() ? { search: search.trim() } : {}),
                ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
            };

            const [currentRes, activeRes, trashedRes] = await Promise.all([
                showTrashed
                    ? productService.getTrashed(params)
                    : productService.getAll(params),
                showTrashed
                    ? productService.getAll({ status: 'all' }).catch(() => null)
                    : Promise.resolve(null),
                !showTrashed
                    ? productService.getTrashed({ status: 'all' }).catch(() => null)
                    : Promise.resolve(null),
            ]);

            setProducts(currentRes.items ?? []);
            setMeta({
                current_page: Number(currentRes.meta?.current_page || page),
                last_page: Number(currentRes.meta?.last_page || 1),
                total: Number(currentRes.meta?.total ?? (currentRes.items?.length ?? 0)),
            });

            if (showTrashed) {
                setTrashedCount(
                    currentRes.meta?.total ?? (currentRes.items?.length ?? 0)
                );
                if (activeRes) {
                    setActiveCount(
                        activeRes.meta?.total ?? (activeRes.items?.length ?? 0)
                    );
                }
            } else {
                setActiveCount(
                    currentRes.meta?.total ?? (currentRes.items?.length ?? 0)
                );
                if (trashedRes) {
                    setTrashedCount(
                        trashedRes.meta?.total ?? (trashedRes.items?.length ?? 0)
                    );
                }
            }
        } catch (err) {
            setProducts([]);
            setErrorMsg(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, [page, search, statusFilter, showTrashed]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchProducts();
        }, 200);
        return () => clearTimeout(timer);
    }, [fetchProducts]);

    const categoryMap = useMemo(
        () => Object.fromEntries(categories.map((c) => [Number(c.id), c.name])),
        [categories]
    );
    const brandMap = useMemo(
        () => Object.fromEntries(brands.map((b) => [Number(b.id), b.name])),
        [brands]
    );

    async function confirmSoftDelete() {
        if (!confirmDeleteItem) return;
        const target = confirmDeleteItem;
        setConfirmDeleteItem(null);
        setBusyId(target.id);
        setNotice('');
        setErrorMsg('');

        try {
            if (showTrashed) {
                await productService.forceDelete(target.id);
                setNotice(`Đã xóa vĩnh viễn sản phẩm #${target.id}.`);
            } else {
                await productService.softDelete(target.id);
                setNotice(`Đã chuyển sản phẩm #${target.id} vào thùng rác.`);
            }
            await fetchProducts();
        } catch (err) {
            setErrorMsg(getErrorMessage(err));
        } finally {
            setBusyId(null);
        }
    }

    async function handleRestore(id) {
        setBusyId(id);
        setNotice('');
        setErrorMsg('');

        try {
            await productService.restore(id);
            setNotice(`Đã khôi phục sản phẩm #${id}.`);
            await fetchProducts();
        } catch (err) {
            setErrorMsg(getErrorMessage(err));
        } finally {
            setBusyId(null);
        }
    }

    return (
        <div className="space-y-5 text-[#475569]">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-bold text-[#0F172A]">Quản lý sản phẩm</h1>
                    <p className="text-sm text-[#64748B]">
                        Danh sách, lọc trạng thái, thùng rác và điều hướng sang trang tạo/sửa riêng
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

            {errorMsg && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
                    {errorMsg}
                </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="flex flex-wrap items-center gap-2">
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                        }}
                        placeholder="Tìm theo tên, slug, ID..."
                        className="w-60 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                    />
                    <select
                        value={statusFilter}
                        onChange={(e) => {
                            setStatusFilter(e.target.value);
                            setPage(1);
                        }}
                        className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                    >
                        <option value="all">Mọi trạng thái</option>
                        <option value="active">active</option>
                        <option value="draft">draft</option>
                        <option value="inactive">inactive</option>
                    </select>
                </div>

                <TrashToggle
                    showTrashed={showTrashed}
                    onChange={(next) => {
                        setShowTrashed(next);
                        setPage(1);
                    }}
                    activeCount={activeCount}
                    trashedCount={trashedCount}
                />
            </div>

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
                        {loading ? (
                            Array.from({ length: 6 }).map((_, idx) => (
                                <tr key={idx} className="animate-pulse">
                                    <td className="px-4 py-3">
                                        <div className="h-3.5 w-8 rounded bg-slate-200" />
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-3">
                                            <div className="h-10 w-10 shrink-0 rounded-lg bg-slate-200" />
                                            <div className="space-y-1.5">
                                                <div className="h-3.5 w-36 rounded bg-slate-200" />
                                                <div className="h-3 w-24 rounded bg-slate-100" />
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="space-y-1.5">
                                            <div className="h-3.5 w-24 rounded bg-slate-200" />
                                            <div className="h-3 w-16 rounded bg-slate-100" />
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="h-3.5 w-14 rounded bg-slate-200" />
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="h-5 w-12 rounded-full bg-slate-200" />
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="h-5 w-16 rounded-full bg-slate-200" />
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="space-y-1">
                                            <div className="h-3 w-20 rounded bg-slate-200" />
                                            <div className="h-2.5 w-12 rounded bg-slate-100" />
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <div className="ml-auto h-6 w-20 rounded-lg bg-slate-200" />
                                    </td>
                                </tr>
                            ))
                        ) : products.length === 0 ? (
                            <tr>
                                <td colSpan={8} className="px-4 py-8 text-center text-[#64748B]">
                                    Không có sản phẩm nào khớp bộ lọc.
                                </td>
                            </tr>
                        ) : (
                            products.map((item) => {
                                const isBusy = busyId === item.id;
                                return (
                                    <tr key={item.id} className="hover:bg-[#F8FAFC]/70">
                                        <td className="px-4 py-3 font-mono text-xs text-[#64748B]">
                                            #{item.id}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <ProductThumb src={item.thumbnail} alt={item.name} />
                                                <div className="min-w-0">
                                                    <Link
                                                        href={`/admin/products/${item.id}`}
                                                        className="block truncate font-semibold text-[#0F172A] hover:underline"
                                                    >
                                                        {item.name}
                                                    </Link>
                                                    <p className="truncate text-xs text-[#64748B]">
                                                        /{item.slug}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-xs">
                                            <p className="font-medium text-[#0F172A]">
                                                {item.category?.name ??
                                                    categoryMap[Number(item.category_id)] ??
                                                    '—'}
                                            </p>
                                            <p className="text-[#64748B]">
                                                {item.brand?.name ??
                                                    (item.brand_id
                                                        ? brandMap[Number(item.brand_id)]
                                                        : null) ??
                                                    '—'}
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
                                            {(() => {
                                                const raw = item.deleted_at || item.updated_at || item.created_at;
                                                const { date, time } = formatDateTimeCell(raw);
                                                return (
                                                    <div>
                                                        <p className="font-medium text-[#0F172A]">
                                                            {item.deleted_at ? `Xóa: ${date}` : date}
                                                        </p>
                                                        {time && <p className="text-[11px] text-[#94A3B8]">{time}</p>}
                                                    </div>
                                                );
                                            })()}
                                        </td>
                                        <td className="px-4 py-3 text-right text-xs">
                                            <div className="inline-flex items-center gap-2">
                                                {!showTrashed ? (
                                                    <>
                                                        <Link
                                                            href={`/admin/products/edit/${item.id}`}
                                                            className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                                                        >
                                                            Sửa
                                                        </Link>
                                                        <button
                                                            type="button"
                                                            disabled={isBusy}
                                                            onClick={() => setConfirmDeleteItem(item)}
                                                            className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                                                        >
                                                            {isBusy ? 'Đang xóa...' : 'Xóa'}
                                                        </button>
                                                    </>
                                                ) : (
                                                    <>
                                                        <button
                                                            type="button"
                                                            disabled={isBusy}
                                                            onClick={() => handleRestore(item.id)}
                                                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-60"
                                                        >
                                                            {isBusy ? 'Đang hoàn tác...' : 'Hoàn tác'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={isBusy}
                                                            onClick={() => setConfirmDeleteItem(item)}
                                                            className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                                                        >
                                                            {isBusy ? 'Đang xóa...' : 'Xóa'}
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

            {confirmDeleteItem && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
                    <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
                        <h2 className="text-base font-bold text-[#0F172A]">
                            {showTrashed ? 'Xác nhận xóa vĩnh viễn' : 'Xác nhận chuyển vào thùng rác'}
                        </h2>
                        <p className="mt-2 text-sm text-[#475569]">
                            {showTrashed ? 'Xóa vĩnh viễn sản phẩm ' : 'Chuyển sản phẩm '}
                            <span className="font-semibold text-[#0F172A]">
                                {confirmDeleteItem.name} (#{confirmDeleteItem.id})
                            </span>{' '}
                            {showTrashed ? 'khỏi hệ thống? Hành động này không thể hoàn tác.' : 'vào thùng rác?'}
                        </p>
                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setConfirmDeleteItem(null)}
                                className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-medium text-[#475569] hover:bg-[#F8FAFC]"
                            >
                                Hủy
                            </button>
                            <button
                                type="button"
                                onClick={confirmSoftDelete}
                                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
                            >
                                Xác nhận xóa
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function ProductsPage() {
    return (
        <Suspense
            fallback={
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-sm text-[#64748B]">
                    Đang tải trang sản phẩm...
                </div>
            }
        >
            <ProductsPageContent />
        </Suspense>
    );
}