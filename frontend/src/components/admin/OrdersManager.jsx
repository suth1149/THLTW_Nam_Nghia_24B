'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { adminFetch } from '@/lib/adminApi';

function formatMoney(amount) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
    }).format(Number(amount || 0));
}

const STATUS_LABEL = {
    pending: 'Chờ xác nhận',
    confirmed: 'Đã xác nhận',
    shipping: 'Đang giao',
    completed: 'Đã giao',
    cancelled: 'Đã hủy',
};

const STATUS_BADGE = {
    pending: 'bg-amber-50 text-amber-800 border-amber-200',
    confirmed: 'bg-sky-50 text-sky-800 border-sky-200',
    shipping: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    cancelled: 'bg-rose-50 text-rose-800 border-rose-200',
};

export default function OrdersManager() {
    const router = useRouter();
    const [orders, setOrders] = useState([]);
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [page, setPage] = useState(1);
    const [searchInput, setSearchInput] = useState('');
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const timer = setTimeout(() => {
            setSearch(searchInput.trim());
            setPage(1);
        }, 400);
        return () => clearTimeout(timer);
    }, [searchInput]);

    const loadOrders = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams();
            params.set('page', String(page));
            if (search) params.set('search', search);
            if (statusFilter) params.set('status', statusFilter);

            const res = await adminFetch(`/orders?${params.toString()}`, { method: 'GET' });
            setOrders(Array.isArray(res?.data) ? res.data : []);
            setMeta({
                current_page: Number(res?.meta?.current_page || 1),
                last_page: Number(res?.meta?.last_page || 1),
                total: Number(res?.meta?.total || 0),
            });
        } catch (err) {
            if (err?.status === 401) {
                router.push('/admin/login');
                return;
            }
            setError(err?.message || 'Không thể tải danh sách đơn hàng.');
            setOrders([]);
        } finally {
            setLoading(false);
        }
    }, [page, search, statusFilter, router]);

    useEffect(() => {
        loadOrders();
    }, [loadOrders]);

    return (
        <div className="space-y-5 text-[#475569]">
            <div>
                <h1 className="text-xl font-bold text-[#0F172A]">Quản lý đơn hàng</h1>
                <p className="text-sm text-[#64748B]">
                    Theo dõi đơn hàng, lọc trạng thái và xem chi tiết xử lý
                </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Tìm mã đơn, tên hoặc email khách..."
                    className="w-64 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                />
                <select
                    value={statusFilter}
                    onChange={(e) => {
                        setStatusFilter(e.target.value);
                        setPage(1);
                    }}
                    className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                >
                    <option value="">Mọi trạng thái</option>
                    <option value="pending">Chờ xác nhận</option>
                    <option value="confirmed">Đã xác nhận</option>
                    <option value="shipping">Đang giao</option>
                    <option value="completed">Đã giao</option>
                    <option value="cancelled">Đã hủy</option>
                </select>
            </div>

            {error && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={loadOrders}
                        className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                        Thử lại
                    </button>
                </div>
            )}

            <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
                <table className="w-full text-left text-sm">
                    <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
                            <th className="px-4 py-3 font-medium">Mã đơn</th>
                            <th className="px-4 py-3 font-medium">Khách hàng</th>
                            <th className="px-4 py-3 font-medium">Tổng tiền</th>
                            <th className="px-4 py-3 font-medium">Trạng thái</th>
                            <th className="px-4 py-3 font-medium">Ngày tạo</th>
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
                        ) : orders.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-4 py-8 text-center text-[#64748B]">
                                    Không có đơn hàng nào phù hợp.
                                </td>
                            </tr>
                        ) : (
                            orders.map((order) => (
                                <tr key={order.id} className="hover:bg-[#F8FAFC]/70">
                                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0F172A]">
                                        <Link href={`/admin/orders/${order.id}`} className="hover:underline">
                                            {order.order_code}
                                        </Link>
                                    </td>
                                    <td className="px-4 py-3">
                                        <p className="font-medium text-[#0F172A]">
                                            {order.customer?.name || `User #${order.user_id}`}
                                        </p>
                                        <p className="text-xs text-[#64748B]">{order.customer?.email || '—'}</p>
                                    </td>
                                    <td className="px-4 py-3 font-semibold text-[#0F172A]">
                                        {formatMoney(order.final_amount)}
                                    </td>
                                    <td className="px-4 py-3">
                                        <span
                                            className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                                STATUS_BADGE[order.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                                            }`}
                                        >
                                            {STATUS_LABEL[order.status] || order.status}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-xs text-[#64748B]">
                                        {order.created_at || '—'}
                                    </td>
                                    <td className="px-4 py-3 text-right text-xs">
                                        <Link
                                            href={`/admin/orders/${order.id}`}
                                            className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                                        >
                                            Chi tiết
                                        </Link>
                                    </td>
                                </tr>
                            ))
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
        </div>
    );
}
