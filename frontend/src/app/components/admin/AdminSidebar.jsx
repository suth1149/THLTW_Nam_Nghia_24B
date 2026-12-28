'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { clearAdminClientTokens } from '@/lib/axios';

const NAV_ITEMS = [
    {
        label: 'Dashboard',
        href: '/admin',
        icon: (
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5.5v-6.5h-5V21H4a1 1 0 01-1-1v-9.5z"
            />
        ),
    },
    {
        label: 'Sản phẩm',
        href: '/admin/products',
        icon: (
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
            />
        ),
    },
    {
        label: 'Danh mục',
        href: '/admin/categories',
        icon: (
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M4 6a2 2 0 012-2h4a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm10 0a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h4a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
            />
        ),
    },
    {
        label: 'Thương hiệu',
        href: '/admin/brands',
        icon: (
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"
            />
        ),
    },
    {
        label: 'Đơn hàng',
        href: '/admin/orders',
        icon: (
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
            />
        ),
    },
    {
        label: 'Người dùng',
        href: '/admin/users',
        icon: (
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
            />
        ),
    },
];

export default function AdminSidebar({
    adminName = 'Admin',
    isAuthenticated = true,
    onLogout,
}) {
    const pathname = usePathname();
    const [isOpen, setIsOpen] = useState(true);
    if (pathname === '/admin/login') {
        return null;
    }

    const initials = (adminName || 'AD')
        .split(' ')
        .filter(Boolean)
        .slice(-2)
        .map((part) => part[0]?.toUpperCase())
        .join('');

    return (
        <aside
            className={`flex shrink-0 flex-col border-r border-[#E2E8F0] bg-[#F8FAFC] transition-all duration-200 ease-in-out ${isOpen ? 'w-64' : 'w-[72px]'
                }`}
        >
            {/* Header + Nút đóng/mở */}
            <div
                className={`flex h-14 items-center border-b border-[#E2E8F0] px-3 ${isOpen ? 'justify-between' : 'justify-center'
                    }`}
            >
                {isOpen && (
                    <Link
                        href="/admin"
                        className="truncate pl-1 text-base font-bold tracking-tight text-[#475569]"
                    >
                        Admin Panel
                    </Link>
                )}

                <button
                    type="button"
                    onClick={() => setIsOpen((prev) => !prev)}
                    title={isOpen ? 'Thu gọn menu' : 'Mở rộng menu'}
                    aria-label={isOpen ? 'Thu gọn menu' : 'Mở rộng menu'}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[#475569] transition hover:bg-[#E2E8F0]"
                >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <rect x="3" y="4" width="18" height="16" rx="2" strokeWidth={1.8} />
                        <line x1="9" y1="4" x2="9" y2="20" strokeWidth={1.8} />
                    </svg>
                </button>
            </div>

            {/* Menu */}
            <nav className="flex-1 space-y-1 p-3">
                {isOpen && (
                    <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                        Quản lý
                    </p>
                )}

                {NAV_ITEMS.map((item) => {
                    const isActive =
                        item.href === '/admin'
                            ? pathname === '/admin'
                            : pathname.startsWith(item.href);

                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            title={!isOpen ? item.label : undefined}
                            className={`flex items-center rounded-xl py-2.5 text-sm transition ${isOpen ? 'gap-3 px-3' : 'justify-center px-0'
                                } ${isActive
                                    ? 'bg-[#BFDBFE] font-semibold text-[#1E3A8A]'
                                    : 'text-[#475569] hover:bg-[#E2E8F0]'
                                }`}
                        >
                            <svg className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                {item.icon}
                            </svg>
                            {isOpen && <span className="truncate">{item.label}</span>}
                        </Link>
                    );
                })}
            </nav>

            {/* Đáy sidebar: Tên admin + Đăng xuất / Đăng nhập */}
            <div className="space-y-2 border-t border-[#CBD5E1] p-3">
                <div
                    className={`flex items-center rounded-xl bg-white/70 p-2 ${isOpen ? 'gap-3' : 'justify-center'
                        }`}
                    title={!isOpen ? adminName : undefined}
                >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#BFDBFE] text-xs font-bold text-[#1E3A8A]">
                        {initials || 'AD'}
                    </div>
                    {isOpen && (
                        <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#475569]">{adminName}</p>
                            <p className="truncate text-xs text-[#64748B]">
                                {isAuthenticated ? 'Quản trị hệ thống' : 'Chưa đăng nhập'}
                            </p>
                        </div>
                    )}
                </div>

                {isAuthenticated ? (
                    <form action={onLogout}>
                        <button
                            type="submit"
                            onClick={() => clearAdminClientTokens()}
                            title={!isOpen ? 'Đăng xuất' : undefined}
                            className={`flex w-full items-center rounded-xl border border-[#CBD5E1] bg-white py-2 text-sm font-medium text-[#475569] transition hover:bg-[#E2E8F0] ${isOpen ? 'justify-center gap-2 px-3' : 'justify-center px-0'
                                }`}
                        >
                            <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={1.8}
                                    d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2h5a2 2 0 012 2v1"
                                />
                            </svg>
                            {isOpen && <span>Đăng xuất</span>}
                        </button>
                    </form>
                ) : (
                    <Link
                        href="/admin/login"
                        title={!isOpen ? 'Đăng nhập' : undefined}
                        className={`flex w-full items-center rounded-xl bg-[#BFDBFE] py-2 text-sm font-semibold text-[#1E3A8A] transition hover:opacity-90 ${isOpen ? 'justify-center gap-2 px-3' : 'justify-center px-0'
                            }`}
                    >
                        <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={1.8}
                                d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a2 2 0 01-2 2H7a2 2 0 01-2-2V7a2 2 0 012-2h6a2 2 0 012 2v1"
                            />
                        </svg>
                        {isOpen && <span>Đăng nhập</span>}
                    </Link>
                )}
            </div>
        </aside>
    );
}