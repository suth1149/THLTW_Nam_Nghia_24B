import { Suspense } from 'react';
import ProductsManager from '../../components/admin/ProductsManager';

export default function AdminProductsPage() {
    return (
        <Suspense
            fallback={
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-sm text-[#64748B]">
                    Đang tải danh sách sản phẩm...
                </div>
            }
        >
            <ProductsManager />
        </Suspense>
    );
}