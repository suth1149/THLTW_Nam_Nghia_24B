import { Suspense } from 'react';
import OrdersManager from '../../components/admin/OrdersManager';

export default function AdminOrdersPage() {
    return (
        <Suspense
            fallback={
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-sm text-[#64748B]">
                    Đang tải danh sách đơn hàng...
                </div>
            }
        >
            <OrdersManager />
        </Suspense>
    );
}