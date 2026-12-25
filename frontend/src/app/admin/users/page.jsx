import { Suspense } from 'react';
import UsersManager from '../../components/admin/UsersManager';

export default function AdminUsersPage() {
    return (
        <Suspense
            fallback={
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-sm text-[#64748B]">
                    Đang tải danh sách người dùng...
                </div>
            }
        >
            <UsersManager />
        </Suspense>
    );
}