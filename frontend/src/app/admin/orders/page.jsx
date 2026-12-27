'use client';

import { useMemo, useState } from 'react';

const INITIAL_ORDERS = [
    {
        id: 501,
        order_code: 'ORD-20261225-501',
        user_id: 12,
        total_amount: 1250000,
        shipping_fee_total: 30000,
        discount_amount: 80000,
        final_amount: 1200000,
        status: 'processing',
        payment_method: 'momo',
        payment_status: 'paid',
        shipping_address_json: {
            recipient: 'Nguyễn Minh Anh',
            phone: '0901234567',
            address: '12 Võ Văn Ngân, Thủ Đức, TP.HCM',
        },
        note: 'Giao giờ hành chính.',
        paid_at: '2026-12-25 09:14:00',
        cancelled_at: null,
        deleted_at: null,
        created_at: '2026-12-25 09:10:00',
        updated_at: '2026-12-25 09:15:00',
    },
    {
        id: 502,
        order_code: 'ORD-20261225-502',
        user_id: 19,
        total_amount: 690000,
        shipping_fee_total: 25000,
        discount_amount: 0,
        final_amount: 715000,
        status: 'pending',
        payment_method: 'cod',
        payment_status: 'unpaid',
        shipping_address_json: {
            recipient: 'Trần Gia Huy',
            phone: '0912345678',
            address: '88 Lê Văn Việt, TP. Thủ Đức',
        },
        note: '',
        paid_at: null,
        cancelled_at: null,
        deleted_at: null,
        created_at: '2026-12-25 11:05:00',
        updated_at: '2026-12-25 11:05:00',
    },
    {
        id: 503,
        order_code: 'ORD-20261224-503',
        user_id: 24,
        total_amount: 1890000,
        shipping_fee_total: 0,
        discount_amount: 190000,
        final_amount: 1700000,
        status: 'cancelled',
        payment_method: 'momo',
        payment_status: 'failed',
        shipping_address_json: {
            recipient: 'Lê Thảo Vy',
            phone: '0987654321',
            address: '45 Nguyễn Huệ, Quận 1, TP.HCM',
        },
        note: 'Khách hủy trước khi đóng gói.',
        paid_at: null,
        cancelled_at: '2026-12-24 17:40:00',
        deleted_at: '2026-12-24 18:00:00',
        created_at: '2026-12-24 16:50:00',
        updated_at: '2026-12-24 18:00:00',
    },
];

const ORDER_STATUS_BADGE = {
    pending: 'bg-amber-50 text-amber-800 border-amber-200',
    processing: 'bg-[#BFDBFE] text-[#1E3A8A] border-[#93C5FD]',
    shipping: 'bg-sky-50 text-sky-800 border-sky-200',
    completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
};

const PAYMENT_STATUS_BADGE = {
    paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    pending: 'bg-amber-50 text-amber-800 border-amber-200',
    unpaid: 'bg-slate-100 text-slate-700 border-slate-200',
    failed: 'bg-rose-50 text-rose-700 border-rose-200',
    refunded: 'bg-purple-50 text-purple-800 border-purple-200',
};

function formatVnd(amount) {
    return `${Number(amount || 0).toLocaleString('vi-VN')} ₫`;
}

function formatAddressJson(raw) {
    if (!raw) return '{\n}';
    if (typeof raw === 'string') {
        try {
            return JSON.stringify(JSON.parse(raw), null, 2);
        } catch {
            return raw;
        }
    }
    return JSON.stringify(raw, null, 2);
}

function summarizeAddress(raw) {
    let obj = raw;
    if (typeof raw === 'string') {
        try {
            obj = JSON.parse(raw);
        } catch {
            return raw || '—';
        }
    }
    if (!obj || typeof obj !== 'object') return '—';
    const parts = [obj.recipient, obj.phone, obj.address].filter(Boolean);
    return parts.length ? parts.join(' · ') : '—';
}

function nowSql() {
    return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

export default function OrdersManager({
    initialOrders = INITIAL_ORDERS,
    apiBaseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api',
}) {
    const [orders, setOrders] = useState(initialOrders);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [paymentStatusFilter, setPaymentStatusFilter] = useState('all');
    const [showTrashed, setShowTrashed] = useState(false);

    const [selectedOrder, setSelectedOrder] = useState(null);
    const [editForm, setEditForm] = useState(null);
    const [jsonError, setJsonError] = useState('');
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState('');

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return orders.filter((item) => {
            const isTrashed = Boolean(item.deleted_at);
            if (showTrashed !== isTrashed) return false;
            if (statusFilter !== 'all' && item.status !== statusFilter) return false;
            if (
                paymentStatusFilter !== 'all' &&
                item.payment_status !== paymentStatusFilter
            ) {
                return false;
            }
            if (!q) return true;
            return (
                item.order_code?.toLowerCase().includes(q) ||
                String(item.id).includes(q) ||
                String(item.user_id).includes(q) ||
                summarizeAddress(item.shipping_address_json).toLowerCase().includes(q)
            );
        });
    }, [orders, search, statusFilter, paymentStatusFilter, showTrashed]);

    function openDetail(order) {
        setJsonError('');
        setSelectedOrder(order);
        setEditForm({
            id: order.id,
            status: order.status ?? 'pending',
            payment_method: order.payment_method ?? 'cod',
            payment_status: order.payment_status ?? 'unpaid',
            shipping_fee_total: order.shipping_fee_total ?? 0,
            discount_amount: order.discount_amount ?? 0,
            note: order.note ?? '',
            shipping_address_json: formatAddressJson(order.shipping_address_json),
            paid_at: order.paid_at ?? '',
            cancelled_at: order.cancelled_at ?? '',
        });
    }

    async function handleSaveOrder(e) {
        e.preventDefault();
        if (!editForm || !selectedOrder) return;
        setJsonError('');
        setNotice('');

        let parsedAddress;
        try {
            parsedAddress = JSON.parse(editForm.shipping_address_json || '{}');
        } catch {
            setJsonError('shipping_address_json phải là JSON hợp lệ.');
            return;
        }

        const shippingFee = Number(editForm.shipping_fee_total) || 0;
        const discount = Number(editForm.discount_amount) || 0;
        const computedFinal = Math.max(
            0,
            Number(selectedOrder.total_amount || 0) + shippingFee - discount
        );
        const timestamp = nowSql();

        const cancelledAt =
            editForm.status === 'cancelled'
                ? editForm.cancelled_at || timestamp
                : null;
        const paidAt =
            editForm.payment_status === 'paid'
                ? editForm.paid_at || timestamp
                : editForm.paid_at || null;

        const payload = {
            status: editForm.status,
            payment_method: editForm.payment_method,
            payment_status: editForm.payment_status,
            shipping_fee_total: shippingFee,
            discount_amount: discount,
            final_amount: computedFinal,
            shipping_address_json: parsedAddress,
            note: editForm.note.trim(),
            paid_at: paidAt,
            cancelled_at: cancelledAt,
        };

        setSaving(true);
        try {
            const res = await fetch(`${apiBaseUrl}/admin/orders/${selectedOrder.id}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify(payload),
            }).catch(() => null);

            const updatedItem = res?.ok
                ? { ...selectedOrder, ...payload, ...(await res.json().catch(() => ({}))).data, updated_at: timestamp }
                : { ...selectedOrder, ...payload, updated_at: timestamp };

            setOrders((prev) =>
                prev.map((o) => (o.id === selectedOrder.id ? updatedItem : o))
            );
            setNotice(
                res?.ok
                    ? `Đã cập nhật đơn ${selectedOrder.order_code}.`
                    : `Đã cập nhật cục bộ đơn ${selectedOrder.order_code} (chưa kết nối API).`
            );
            setSelectedOrder(null);
            setEditForm(null);
        } finally {
            setSaving(false);
        }
    }

    async function handleSoftDelete(id) {
        const timestamp = nowSql();
        await fetch(`${apiBaseUrl}/admin/orders/${id}`, {
            method: 'DELETE',
            headers: { Accept: 'application/json' },
            credentials: 'include',
        }).catch(() => null);

        setOrders((prev) =>
            prev.map((o) =>
                o.id === id ? { ...o, deleted_at: timestamp, updated_at: timestamp } : o
            )
        );
        setNotice(`Đã chuyển đơn #${id} vào thùng rác.`);
    }

    async function handleRestore(id) {
        const timestamp = nowSql();
        await fetch(`${apiBaseUrl}/admin/orders/${id}/restore`, {
            method: 'POST',
            headers: { Accept: 'application/json' },
            credentials: 'include',
        }).catch(() => null);

        setOrders((prev) =>
            prev.map((o) =>
                o.id === id ? { ...o, deleted_at: null, updated_at: timestamp } : o
            )
        );
        setNotice(`Đã khôi phục đơn #${id}.`);
    }

    return (
        <div className="space-y-5 text-[#475569]">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-bold text-[#0F172A]">Quản lý đơn hàng</h1>
                    <p className="text-sm text-[#64748B]">
                        Theo dõi `order_code`, giá trị (`total_amount`, `shipping_fee_total`, `discount_amount`, `final_amount`), thanh toán &amp; soft delete
                    </p>
                </div>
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
                        placeholder="Tìm mã đơn, ID, user_id, địa chỉ..."
                        className="w-60 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                    />
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                    >
                        <option value="all">Mọi trạng thái đơn</option>
                        <option value="pending">pending</option>
                        <option value="processing">processing</option>
                        <option value="shipping">shipping</option>
                        <option value="completed">completed</option>
                        <option value="cancelled">cancelled</option>
                    </select>
                    <select
                        value={paymentStatusFilter}
                        onChange={(e) => setPaymentStatusFilter(e.target.value)}
                        className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                    >
                        <option value="all">Mọi TT thanh toán</option>
                        <option value="unpaid">unpaid</option>
                        <option value="pending">pending</option>
                        <option value="paid">paid</option>
                        <option value="failed">failed</option>
                        <option value="refunded">refunded</option>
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
                            <th className="px-4 py-3 font-medium">Mã đơn / User</th>
                            <th className="px-4 py-3 font-medium">Giá trị</th>
                            <th className="px-4 py-3 font-medium">Thanh toán</th>
                            <th className="px-4 py-3 font-medium">Trạng thái</th>
                            <th className="px-4 py-3 font-medium">Giao nhận &amp; mốc</th>
                            <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                        {filtered.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-4 py-8 text-center text-[#64748B]">
                                    Không có đơn hàng nào khớp bộ lọc.
                                </td>
                            </tr>
                        ) : (
                            filtered.map((order) => (
                                <tr key={order.id} className="hover:bg-[#F8FAFC]/70">
                                    <td className="px-4 py-3">
                                        <p className="font-semibold text-[#0F172A]">
                                            {order.order_code}
                                        </p>
                                        <p className="text-xs text-[#64748B]">
                                            ID #{order.id} · User #{order.user_id}
                                        </p>
                                    </td>
                                    <td className="px-4 py-3 text-xs">
                                        <p className="text-sm font-bold text-[#0F172A]">
                                            {formatVnd(order.final_amount)}
                                        </p>
                                        <p className="text-[#64748B]">
                                            Tạm tính: {formatVnd(order.total_amount)} · Ship:{' '}
                                            {formatVnd(order.shipping_fee_total)} · Giảm:{' '}
                                            {formatVnd(order.discount_amount)}
                                        </p>
                                    </td>
                                    <td className="px-4 py-3 text-xs">
                                        <p className="font-semibold uppercase text-[#0F172A]">
                                            {order.payment_method || '—'}
                                        </p>
                                        <span
                                            className={`mt-1 inline-block rounded-full border px-2 py-0.5 font-medium ${PAYMENT_STATUS_BADGE[order.payment_status] ||
                                                PAYMENT_STATUS_BADGE.unpaid
                                                }`}
                                        >
                                            {order.payment_status}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span
                                            className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${ORDER_STATUS_BADGE[order.status] ||
                                                ORDER_STATUS_BADGE.pending
                                                }`}
                                        >
                                            {order.status}
                                        </span>
                                    </td>
                                    <td className="max-w-xs px-4 py-3 text-xs text-[#64748B]">
                                        <p className="truncate text-[#0F172A]">
                                            {summarizeAddress(order.shipping_address_json)}
                                        </p>
                                        <p>Tạo: {order.created_at || '—'}</p>
                                        {order.paid_at && <p>Trả: {order.paid_at}</p>}
                                        {order.cancelled_at && (
                                            <p className="text-rose-700">Hủy: {order.cancelled_at}</p>
                                        )}
                                        {order.deleted_at && (
                                            <p className="text-rose-700">Xóa: {order.deleted_at}</p>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-right text-xs">
                                        <div className="inline-flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => openDetail(order)}
                                                className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                                            >
                                                Chi tiết / Sửa
                                            </button>
                                            {!order.deleted_at ? (
                                                <button
                                                    type="button"
                                                    onClick={() => handleSoftDelete(order.id)}
                                                    className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100"
                                                >
                                                    Xóa
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => handleRestore(order.id)}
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

            {/* Modal Chi tiết & Cập nhật */}
            {selectedOrder && editForm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
                    <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
                        <div className="mb-4 flex items-center justify-between">
                            <div>
                                <h2 className="text-lg font-bold text-[#0F172A]">
                                    {selectedOrder.order_code} (#{selectedOrder.id})
                                </h2>
                                <p className="text-xs text-[#64748B]">
                                    User #{selectedOrder.user_id} · Cập nhật: {selectedOrder.updated_at || '—'}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedOrder(null);
                                    setEditForm(null);
                                }}
                                className="rounded-lg px-2 py-1 text-sm text-[#64748B] hover:bg-[#F8FAFC]"
                            >
                                Đóng
                            </button>
                        </div>

                        <form onSubmit={handleSaveOrder} className="space-y-4">
                            <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs sm:grid-cols-4">
                                <div>
                                    <span className="text-[#64748B]">total_amount</span>
                                    <p className="mt-0.5 font-semibold text-[#0F172A]">
                                        {formatVnd(selectedOrder.total_amount)}
                                    </p>
                                </div>
                                <div>
                                    <span className="text-[#64748B]">shipping_fee_total</span>
                                    <input
                                        type="number"
                                        min={0}
                                        value={editForm.shipping_fee_total}
                                        onChange={(e) =>
                                            setEditForm((p) => ({
                                                ...p,
                                                shipping_fee_total: e.target.value,
                                            }))
                                        }
                                        className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-xs text-[#0F172A]"
                                    />
                                </div>
                                <div>
                                    <span className="text-[#64748B]">discount_amount</span>
                                    <input
                                        type="number"
                                        min={0}
                                        value={editForm.discount_amount}
                                        onChange={(e) =>
                                            setEditForm((p) => ({
                                                ...p,
                                                discount_amount: e.target.value,
                                            }))
                                        }
                                        className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-xs text-[#0F172A]"
                                    />
                                </div>
                                <div>
                                    <span className="text-[#64748B]">final_amount</span>
                                    <p className="mt-0.5 font-bold text-[#1E3A8A]">
                                        {formatVnd(
                                            Math.max(
                                                0,
                                                Number(selectedOrder.total_amount || 0) +
                                                (Number(editForm.shipping_fee_total) || 0) -
                                                (Number(editForm.discount_amount) || 0)
                                            )
                                        )}
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                                        Trạng thái (`status`)
                                    </label>
                                    <select
                                        value={editForm.status}
                                        onChange={(e) =>
                                            setEditForm((p) => ({ ...p, status: e.target.value }))
                                        }
                                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
                                    >
                                        <option value="pending">pending</option>
                                        <option value="processing">processing</option>
                                        <option value="shipping">shipping</option>
                                        <option value="completed">completed</option>
                                        <option value="cancelled">cancelled</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                                        Phương thức (`payment_method`)
                                    </label>
                                    <select
                                        value={editForm.payment_method}
                                        onChange={(e) =>
                                            setEditForm((p) => ({
                                                ...p,
                                                payment_method: e.target.value,
                                            }))
                                        }
                                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
                                    >
                                        <option value="cod">cod</option>
                                        <option value="momo">momo</option>
                                        <option value="bank_transfer">bank_transfer</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                                        TT thanh toán (`payment_status`)
                                    </label>
                                    <select
                                        value={editForm.payment_status}
                                        onChange={(e) =>
                                            setEditForm((p) => ({
                                                ...p,
                                                payment_status: e.target.value,
                                            }))
                                        }
                                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
                                    >
                                        <option value="unpaid">unpaid</option>
                                        <option value="pending">pending</option>
                                        <option value="paid">paid</option>
                                        <option value="failed">failed</option>
                                        <option value="refunded">refunded</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                                    Địa chỉ giao hàng (`shipping_address_json`)
                                </label>
                                <textarea
                                    rows={4}
                                    value={editForm.shipping_address_json}
                                    onChange={(e) =>
                                        setEditForm((p) => ({
                                            ...p,
                                            shipping_address_json: e.target.value,
                                        }))
                                    }
                                    className="w-full rounded-xl border border-[#E2E8F0] font-mono text-xs text-[#0F172A]"
                                />
                                {jsonError && (
                                    <p className="mt-1 text-xs text-rose-600">{jsonError}</p>
                                )}
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                                    Ghi chú (`note`)
                                </label>
                                <textarea
                                    rows={2}
                                    value={editForm.note}
                                    onChange={(e) =>
                                        setEditForm((p) => ({ ...p, note: e.target.value }))
                                    }
                                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedOrder(null);
                                        setEditForm(null);
                                    }}
                                    className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-medium text-[#475569]"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="rounded-xl bg-[#0F172A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60"
                                >
                                    {saving ? 'Đang lưu...' : 'Lưu đơn hàng'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}