import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { adminLogoutAction } from '@/actions/adminAuth';
import AdminShell from '@/components/admin/AdminShell';

export default function AdminLayout({ children }) {
    async function handleLogout() {
        'use server';
        await adminLogoutAction();
        redirect('/admin/login');
    }

    return (
        <Suspense fallback={<div className="min-h-screen bg-white p-6 text-sm text-[#64748B]">Đang tải...</div>}>
            <AdminShell onLogout={handleLogout}>{children}</AdminShell>
        </Suspense>
    );
}
