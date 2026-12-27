import { Suspense } from 'react';
import OrderDetail from '@/components/admin/OrderDetail';

async function OrderDetailWrapper({ params }) {
    const { id } = await params;
    return <OrderDetail orderId={id} />;
}

export default function AdminOrderDetailPage({ params }) {
    return (
        <Suspense
            fallback={
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-sm text-[#64748B]">
                    Đang tải chi tiết đơn hàng...
                </div>
            }
        >
            <OrderDetailWrapper params={params} />
        </Suspense>
    );
}
