import { Suspense } from 'react';
import CategoriesManager from '../../components/admin/CategoriesManager';

export default function AdminCategoriesPage() {
    return (
        <Suspense
            fallback={
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-sm text-[#64748B]">
                    Đang tải danh sách danh mục...
                </div>
            }
        >
            <CategoriesManager />
        </Suspense>
    );
}