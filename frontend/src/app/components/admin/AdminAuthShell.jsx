import { redirect } from 'next/navigation';
import { adminLogoutAction, getAdminToken } from '../../../actions/adminAuth';
import AdminSidebar from './AdminSidebar';

export default async function AdminAuthShell() {
    const token = await getAdminToken();
    if (!token) {
        redirect('/admin/login');
    }

    async function handleLogout() {
        'use server';
        await adminLogoutAction();
        redirect('/admin/login');
    }

    return (
        <AdminSidebar
            adminName="Admin"
            isAuthenticated={Boolean(token)}
            onLogout={handleLogout}
        />
    );
}