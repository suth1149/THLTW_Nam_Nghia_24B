import { Suspense } from 'react';
import AdminShell from '@/components/admin/AdminShell';

export default function ProtectedAdminLayout({ children }) {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen bg-white p-6 text-sm text-[#64748B]">
                    Đang tải...
                </div>
            }
        >
            <AdminShell>{children}</AdminShell>
        </Suspense>
    );
}
