import { Suspense } from 'react';
import BrandsManager from '../../components/admin/BrandsManager';

export default function AdminBrandsPage() {
    return (
        <Suspense
            fallback={
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-sm text-[#64748B]">
                    Đang tải danh sách thương hiệu...
                </div>
            }
        >
            <BrandsManager />
        </Suspense>
    );
}