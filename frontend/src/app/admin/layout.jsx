import { Suspense } from 'react';
import AdminAuthShell from '../components/admin/AdminAuthShell';

export default function AdminLayout({ children }) {
    return (
        <div className="flex min-h-screen bg-white">
            <Suspense
                fallback={
                    <aside className="w-64 shrink-0 border-r border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm text-[#64748B]">
                        Đang tải menu...
                    </aside>
                }
            >
                <AdminAuthShell />
            </Suspense>
            <main className="flex-1 p-6">{children}</main>
        </div>
    );
}