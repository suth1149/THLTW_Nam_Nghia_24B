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

const NEXT_STATUSES = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['shipping', 'cancelled'],
    shipping: ['completed'],
    completed: [],
    cancelled: [],
};

export default function OrderDetail({ orderId }) {
    const router = useRouter();
    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);
    const [error, setError] = useState('');
    const [updating, setUpdating] = useState(false);
    const [notice, setNotice] = useState('');

    const loadOrder = useCallback(async () => {
        setLoading(true);
        setError('');
        setNotFound(false);
        try {
            const res = await adminFetch(`/orders/${orderId}`, { method: 'GET' });
            setOrder(res?.data || null);
        } catch (err) {
            if (err?.status === 401) {
                router.push('/admin/login');
                return;
            }
            if (err?.status === 404) {
                setNotFound(true);
                return;
            }
            setError(err?.message || 'Không thể tải chi tiết đơn hàng.');
        } finally {
            setLoading(false);
        }
    }, [orderId, router]);

    useEffect(() => {
        loadOrder();
    }, [loadOrder]);

    async function handleStatusChange(nextStatus) {
        if (!window.confirm(`Xác nhận chuyển trạng thái sang "${STATUS_LABEL[nextStatus] || nextStatus}"?`)) {
            return;
        }
        setNotice('');
        setError('');
        setUpdating(true);
        try {
            const res = await adminFetch(`/orders/${orderId}/status`, {
                method: 'PUT',
                body: JSON.stringify({ status: nextStatus }),
            });
            setOrder(res?.data || order);
            setNotice('Đã cập nhật trạng thái đơn hàng.');
        } catch (err) {
            if (err?.status === 401) {
                router.push('/admin/login');
                return;
            }
            setError(err?.message || 'Không thể cập nhật trạng thái đơn hàng.');
        } finally {
            setUpdating(false);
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
                    Không tìm thấy đơn hàng.
                </div>
                <Link
                    href="/admin/orders"
                    className="inline-block rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                    ← Quay lại danh sách
                </Link>
            </div>
        );
    }

    if (error && !order) {
        return (
            <div className="space-y-4">
                <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={loadOrder}
                        className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                        Thử lại
                    </button>
                </div>
                <Link
                    href="/admin/orders"
                    className="inline-block rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#0F172A]"
                >
                    ← Quay lại danh sách
                </Link>
            </div>
        );
    }

    if (!order) return null;

    const addr = order.shipping_address_json || {};
    const nextOptions = NEXT_STATUSES[order.status] || [];

    return (
        <div className="space-y-5 text-[#475569]">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-bold text-[#0F172A]">
                        Đơn hàng #{order.order_code}
                    </h1>
                    <p className="text-sm text-[#64748B]">Ngày tạo: {order.created_at || '—'}</p>
                </div>
                <Link
                    href="/admin/orders"
                    className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                    ← Quay lại danh sách
                </Link>
            </div>

            {notice && (
                <div className="rounded-xl border border-[#93C5FD] bg-[#BFDBFE]/50 px-4 py-2.5 text-sm text-[#1E3A8A]">
                    {notice}
                </div>
            )}

            {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
                    {error}
                </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-2 text-sm">
                    <h2 className="font-semibold text-[#0F172A]">Thông tin khách hàng</h2>
                    <p>Tên: <span className="font-medium text-[#0F172A]">{order.customer?.name || '—'}</span></p>
                    <p>Email: {order.customer?.email || '—'}</p>
                    <p>SĐT: {order.customer?.phone || '—'}</p>
                </div>

                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-2 text-sm">
                    <h2 className="font-semibold text-[#0F172A]">Địa chỉ giao hàng</h2>
                    <p>Người nhận: <span className="font-medium text-[#0F172A]">{addr.recipient || addr.name || '—'}</span></p>
                    <p>SĐT: {addr.phone || '—'}</p>
                    <p>Địa chỉ: {addr.address || addr.full_address || '—'}</p>
                    {order.note && <p>Ghi chú: {order.note}</p>}
                </div>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-[#0F172A]">Trạng thái hiện tại:</span>
                    <span
                        className={`inline-block rounded-full border px-3 py-1 text-xs font-semibold ${
                            STATUS_BADGE[order.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                    >
                        {STATUS_LABEL[order.status] || order.status}
                    </span>
                </div>

                {nextOptions.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-[#64748B]">Chuyển trạng thái:</span>
                        {nextOptions.map((st) => (
                            <button
                                key={st}
                                type="button"
                                disabled={updating}
                                onClick={() => handleStatusChange(st)}
                                className="rounded-xl bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50"
                            >
                                {STATUS_LABEL[st] || st}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
                <table className="w-full text-left text-sm">
                    <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
                            <th className="px-4 py-3 font-medium">Sản phẩm</th>
                            <th className="px-4 py-3 font-medium">Biến thể / SKU</th>
                            <th className="px-4 py-3 font-medium">Đơn giá</th>
                            <th className="px-4 py-3 font-medium">Số lượng</th>
                            <th className="px-4 py-3 text-right font-medium">Thành tiền</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                        {(order.items || []).map((item) => (
                            <tr key={item.id}>
                                <td className="px-4 py-3 font-medium text-[#0F172A]">{item.product_name}</td>
                                <td className="px-4 py-3 text-xs text-[#64748B]">
                                    {item.variant_info || '—'} {item.sku ? `(${item.sku})` : ''}
                                </td>
                                <td className="px-4 py-3">{formatMoney(item.price)}</td>
                                <td className="px-4 py-3">{item.quantity}</td>
                                <td className="px-4 py-3 text-right font-semibold text-[#0F172A]">
                                    {formatMoney(item.total_price)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-sm space-y-1 text-right">
                <p>Tạm tính: <span className="font-medium text-[#0F172A]">{formatMoney(order.total_amount)}</span></p>
                <p>Phí vận chuyển: <span className="font-medium text-[#0F172A]">{formatMoney(order.shipping_fee_total)}</span></p>
                <p>Giảm giá: <span className="font-medium text-[#0F172A]">-{formatMoney(order.discount_amount)}</span></p>
                <p className="text-base font-bold text-[#0F172A]">
                    Tổng thanh toán: {formatMoney(order.final_amount)}
                </p>
            </div>
        </div>
    );
}
