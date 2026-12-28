'use client';

import { usePathname } from 'next/navigation';
import Sidebar from '@/components/admin/Sidebar';

export default function AdminShell({ children, onLogout }) {
    const pathname = usePathname();

    if (pathname === '/admin/login') {
        return <>{children}</>;
    }

    return (
        <div className="flex min-h-screen bg-white">
            <Sidebar adminName="Admin" isAuthenticated onLogout={onLogout} />
            <main className="flex-1 p-6">{children}</main>
        </div>
    );
}
