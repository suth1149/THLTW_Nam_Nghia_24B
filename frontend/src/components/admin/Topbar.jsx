'use client';

export default function Topbar({ title = 'Admin Panel', onLogout }) {
    return (
        <header className="flex h-14 items-center justify-between border-b border-[#E2E8F0] bg-white px-6">
            <span className="text-sm font-semibold text-[#0F172A]">{title}</span>
            {onLogout && (
                <button
                    type="button"
                    onClick={onLogout}
                    className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#475569] hover:bg-[#F8FAFC]"
                >
                    Đăng xuất
                </button>
            )}
        </header>
    );
}

