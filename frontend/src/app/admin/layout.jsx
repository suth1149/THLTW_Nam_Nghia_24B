export const instant = false;

import AdminAuthShell from '../components/admin/AdminAuthShell';

export default function ProtectedAdminLayout({ children }) {
    return (
        <AdminAuthShell>
            {children}
        </AdminAuthShell>
    );
}
