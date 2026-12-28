
import { redirect } from 'next/navigation';
import { adminLogoutAction, getAdminToken } from '../../../actions/adminAuth';
import AdminSidebar from './AdminSidebar';

const API_URL =
    process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api';

const ALLOWED_ROLES = new Set(['admin', 'staff']);

async function fetchCurrentAdmin(token) {
    try {
        const res = await fetch(`${API_URL}/me`, {
            headers: {
                Accept: 'application/json',
                Authorization: `Bearer ${token}`,
            },
            cache: 'no-store',
        });

        if (!res.ok) {
            return null;
        }

        const payload = await res.json().catch(() => null);
        return payload?.data ?? payload?.user ?? payload ?? null;
    } catch {
        return null;
    }
}

export default async function AdminAuthShell({ children }) {
    const token = await getAdminToken();

    if (!token) {
        redirect('/admin/login');
    }

    const me = await fetchCurrentAdmin(token);

    const isValidRole =
        me?.role && ALLOWED_ROLES.has(String(me.role));

    const isActive =
        me?.status === undefined ||
        me.status === 'active' ||
        me.status === 1 ||
        me.status === true;

    if (!me || !isValidRole || !isActive) {
        await adminLogoutAction();
        redirect('/admin/login');
    }

    async function handleLogout() {
        'use server';

        await adminLogoutAction();
        redirect('/admin/login');
    }

    return (
        <div className="flex min-h-screen bg-white">
            {/* Sidebar */}
            <AdminSidebar
                adminName={me?.name || 'Admin'}
                isAuthenticated={true}
                onLogout={handleLogout}
            />

            {/* Nội dung trang admin */}
            <main className="min-w-0 flex-1">
                {children}
            </main>
        </div>
    );
}
