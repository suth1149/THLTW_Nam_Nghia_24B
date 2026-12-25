'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';

const PERIOD_DATA = {
    '7d': {
        label: '7 ngày',
        kpis: [
            {
                title: 'Doanh thu',
                value: '284.500.000 ₫',
                delta: '+11,4%',
                note: 'so với 7 ngày trước',
            },
            {
                title: 'Đơn chờ xử lý',
                value: '23',
                delta: '198 tổng đơn',
                note: 'cần xác nhận & đóng gói',
            },
            {
                title: 'Khách hàng mới',
                value: '164',
                delta: '+15,2%',
                note: 'tài khoản đăng ký mới',
            },
            {
                title: 'Giá trị đơn TB',
                value: '1.436.000 ₫',
                delta: '+4,1%',
                note: 'tỷ lệ chuyển đổi 3,8%',
            },
        ],
        chart: [
            { label: 'T2', orders: 24, revenue: 34 },
            { label: 'T3', orders: 31, revenue: 42 },
            { label: 'T4', orders: 28, revenue: 39 },
            { label: 'T5', orders: 36, revenue: 51 },
            { label: 'T6', orders: 41, revenue: 58 },
            { label: 'T7', orders: 26, revenue: 33 },
            { label: 'CN', orders: 18, revenue: 27 },
        ],
    },
    '30d': {
        label: '30 ngày',
        kpis: [
            {
                title: 'Doanh thu',
                value: '1.248.000.000 ₫',
                delta: '+12,5%',
                note: 'so với tháng trước',
            },
            {
                title: 'Đơn chờ xử lý',
                value: '97',
                delta: '1.204 tổng đơn',
                note: 'cần xác nhận & đóng gói',
            },
            {
                title: 'Khách hàng mới',
                value: '892',
                delta: '+24,1%',
                note: 'tài khoản đăng ký mới',
            },
            {
                title: 'Giá trị đơn TB',
                value: '1.036.000 ₫',
                delta: '+6,7%',
                note: 'tỷ lệ chuyển đổi 3,9%',
            },
        ],
        chart: [
            { label: 'W1', orders: 260, revenue: 270 },
            { label: 'W2', orders: 295, revenue: 310 },
            { label: 'W3', orders: 312, revenue: 338 },
            { label: 'W4', orders: 337, revenue: 330 },
        ],
    },
};

const BEST_SELLERS = [
    {
        id: 'SKU-01',
        name: 'Áo khoác gió tối giản',
        price: '690.000 ₫',
        sold: 185,
        spark: [18, 22, 20, 29, 34, 38, 44],
    },
    {
        id: 'SKU-02',
        name: 'Balo canvas chống nước',
        price: '540.000 ₫',
        sold: 142,
        spark: [12, 15, 19, 17, 23, 27, 31],
    },
    {
        id: 'SKU-03',
        name: 'Tai nghe chụp tai ANC',
        price: '1.890.000 ₫',
        sold: 96,
        spark: [9, 11, 10, 14, 16, 15, 19],
    },
    {
        id: 'SKU-04',
        name: 'Bình giữ nhiệt 750ml',
        price: '320.000 ₫',
        sold: 214,
        spark: [25, 24, 28, 30, 29, 35, 40],
    },
];

const RECENT_ORDERS = [
    {
        code: '#ORD-1048',
        customer: 'Nguyễn Minh Anh',
        item: 'Áo khoác gió tối giản',
        total: '690.000 ₫',
        status: 'Chờ xác nhận',
    },
    {
        code: '#ORD-1047',
        customer: 'Trần Gia Huy',
        item: 'Tai nghe chụp tai ANC',
        total: '1.890.000 ₫',
        status: 'Đang giao',
    },
    {
        code: '#ORD-1046',
        customer: 'Lê Thảo Vy',
        item: 'Balo canvas chống nước',
        total: '540.000 ₫',
        status: 'Hoàn tất',
    },
    {
        code: '#ORD-1045',
        customer: 'Phạm Quốc Bảo',
        item: 'Bình giữ nhiệt 750ml',
        total: '640.000 ₫',
        status: 'Hoàn tất',
    },
];

const LOW_STOCK = [
    { sku: 'TS-BLK-L', name: 'Áo thun Cotton 250gsm (L)', stock: 4, min: 15 },
    { sku: 'BAG-SND-01', name: 'Túi đeo chéo Canvas', stock: 6, min: 20 },
    { sku: 'CAP-NVY', name: 'Mũ lưỡi trai kaki', stock: 8, min: 25 },
];

const STATUS_STYLE = {
    'Chờ xác nhận': 'bg-amber-50 text-amber-800 border-amber-200',
    'Đang giao': 'bg-[#BFDBFE] text-[#1E3A8A] border-[#93C5FD]',
    'Hoàn tất': 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

function Sparkline({ values }) {
    const max = Math.max(...values);
    const min = Math.min(...values);
    const span = max - min || 1;
    const points = values
        .map((v, i) => {
            const x = (i / (values.length - 1)) * 76 + 2;
            const y = 24 - ((v - min) / span) * 18;
            return `${x},${y}`;
        })
        .join(' ');

    return (
        <svg viewBox="0 0 80 28" className="h-7 w-20 shrink-0" aria-hidden="true">
            <polyline
                fill="none"
                stroke="#2563EB"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points}
            />
        </svg>
    );
}

export default function AdminDashboardPage() {
    const [period, setPeriod] = useState('30d');
    const current = PERIOD_DATA[period];

    const linePoints = useMemo(() => {
        const max = Math.max(...current.chart.map((d) => d.revenue));
        return current.chart
            .map((d, idx) => {
                const x =
                    current.chart.length === 1
                        ? 240
                        : (idx / (current.chart.length - 1)) * 460 + 20;
                const y = 155 - (d.revenue / (max || 1)) * 125;
                return `${x},${y}`;
            })
            .join(' ');
    }, [current]);

    return (
        <div className="space-y-6 text-[#475569]">
            {/* Action bar gọn */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-bold text-[#0F172A]">Dashboard</h1>
                    <p className="text-sm text-[#64748B]">
                        Tổng quan vận hành cửa hàng (dữ liệu mẫu e-commerce)
                    </p>
                </div>
                <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
                    {Object.entries(PERIOD_DATA).map(([key, cfg]) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setPeriod(key)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${period === key
                                ? 'bg-[#BFDBFE] text-[#1E3A8A]'
                                : 'text-[#475569] hover:text-[#0F172A]'
                                }`}
                        >
                            {cfg.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* 4 KPI */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {current.kpis.map((kpi) => (
                    <div
                        key={kpi.title}
                        className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5"
                    >
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-[#475569]">
                                {kpi.title}
                            </span>
                            <span className="rounded-full bg-[#BFDBFE] px-2.5 py-0.5 text-xs font-semibold text-[#1E3A8A]">
                                {kpi.delta}
                            </span>
                        </div>
                        <p className="mt-3 text-2xl font-bold text-[#0F172A]">{kpi.value}</p>
                        <p className="mt-1 text-xs text-[#64748B]">{kpi.note}</p>
                    </div>
                ))}
            </section>

            {/* Order Overview + Best-Selling */}
            <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
                    <div className="mb-3 flex items-center justify-between">
                        <div>
                            <h2 className="text-base font-semibold text-[#0F172A]">
                                Order Overview
                            </h2>
                            <p className="text-xs text-[#64748B]">
                                Nhịp doanh thu tương đối theo mốc thời gian
                            </p>
                        </div>
                        <span className="text-xs font-medium text-[#64748B]">
                            {current.label}
                        </span>
                    </div>
                    <svg
                        viewBox="0 0 500 180"
                        className="h-44 w-full"
                        role="img"
                        aria-label="Biểu đồ doanh thu"
                    >
                        <line
                            x1="20"
                            y1="155"
                            x2="480"
                            y2="155"
                            stroke="#E2E8F0"
                            strokeWidth="1.5"
                        />
                        <polyline
                            fill="none"
                            stroke="#0F172A"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={linePoints}
                        />
                        {current.chart.map((d, idx) => {
                            const max = Math.max(...current.chart.map((item) => item.revenue));
                            const x =
                                current.chart.length === 1
                                    ? 240
                                    : (idx / (current.chart.length - 1)) * 460 + 20;
                            const y = 155 - (d.revenue / (max || 1)) * 125;
                            return (
                                <g key={d.label}>
                                    <circle cx={x} cy={y} r="4" fill="#2563EB" />
                                    <text
                                        x={x}
                                        y="174"
                                        textAnchor="middle"
                                        className="fill-[#64748B] text-[11px]"
                                    >
                                        {d.label}
                                    </text>
                                </g>
                            );
                        })}
                    </svg>
                </div>

                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 lg:col-span-5">
                    <div className="mb-3 flex items-center justify-between">
                        <h2 className="text-base font-semibold text-[#0F172A]">
                            Best-Selling Products
                        </h2>
                        <Link
                            href="/admin/products"
                            className="text-xs font-semibold text-[#1E3A8A] hover:underline"
                        >
                            Xem tất cả
                        </Link>
                    </div>
                    <div className="divide-y divide-[#E2E8F0]">
                        {BEST_SELLERS.map((p) => (
                            <div
                                key={p.id}
                                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                            >
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-medium text-[#0F172A]">
                                        {p.name}
                                    </p>
                                    <p className="text-xs text-[#64748B]">
                                        {p.price} · Đã bán {p.sold}
                                    </p>
                                </div>
                                <Sparkline values={p.spark} />
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Recent Orders + Inventory Snapshot */}
            <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 lg:col-span-8">
                    <div className="mb-3 flex items-center justify-between">
                        <h2 className="text-base font-semibold text-[#0F172A]">
                            Recent Orders
                        </h2>
                        <Link
                            href="/admin/orders"
                            className="text-xs font-semibold text-[#1E3A8A] hover:underline"
                        >
                            Quản lý đơn
                        </Link>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr className="border-b border-[#E2E8F0] text-xs text-[#64748B]">
                                    <th className="pb-2.5 font-medium">Mã đơn</th>
                                    <th className="pb-2.5 font-medium">Khách hàng</th>
                                    <th className="pb-2.5 font-medium">Sản phẩm</th>
                                    <th className="pb-2.5 font-medium">Tổng tiền</th>
                                    <th className="pb-2.5 font-medium">Trạng thái</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E2E8F0]">
                                {RECENT_ORDERS.map((order) => (
                                    <tr key={order.code}>
                                        <td className="py-3 font-semibold text-[#0F172A]">
                                            {order.code}
                                        </td>
                                        <td className="py-3">{order.customer}</td>
                                        <td className="py-3 text-[#64748B]">{order.item}</td>
                                        <td className="py-3 font-medium text-[#0F172A]">
                                            {order.total}
                                        </td>
                                        <td className="py-3">
                                            <span
                                                className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[order.status] || ''
                                                    }`}
                                            >
                                                {order.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 lg:col-span-4">
                    <div className="mb-3 flex items-center justify-between">
                        <h2 className="text-base font-semibold text-[#0F172A]">
                            Inventory Snapshot
                        </h2>
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                            {LOW_STOCK.length} cảnh báo
                        </span>
                    </div>
                    <div className="space-y-3">
                        {LOW_STOCK.map((item) => {
                            const pct = Math.min(100, Math.round((item.stock / item.min) * 100));
                            return (
                                <div
                                    key={item.sku}
                                    className="rounded-xl border border-[#E2E8F0] bg-white p-3"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="truncate text-sm font-medium text-[#0F172A]">
                                            {item.name}
                                        </p>
                                        <span className="shrink-0 text-xs font-semibold text-amber-700">
                                            Còn {item.stock}
                                        </span>
                                    </div>
                                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                                        <div
                                            className="h-full rounded-full bg-[#2563EB]"
                                            style={{ width: `${pct}%` }}
                                        />
                                    </div>
                                    <p className="mt-1 text-[11px] text-[#64748B]">
                                        SKU: {item.sku} · Ngưỡng tối thiểu {item.min}
                                    </p>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>
        </div>
    );
}