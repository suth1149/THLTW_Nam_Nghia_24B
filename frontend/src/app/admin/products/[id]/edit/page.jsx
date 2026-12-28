import { Suspense } from 'react';
import PageHeader from '@/components/admin/PageHeader';
import ProductForm from '@/components/admin/ProductForm';

async function ProductEditContent({ params }) {
    const { id } = await params;
    return (
        <>
            <PageHeader
                title={`Chỉnh sửa sản phẩm #${id}`}
                description="Cập nhật thông tin sản phẩm"
            />
            <ProductForm mode="edit" productId={id} />
        </>
    );
}

export default function AdminProductEditPage({ params }) {
    return (
        <div className="space-y-5 text-[#475569]">
            <Suspense
                fallback={
                    <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-sm text-[#64748B]">
                        Đang tải...
                    </div>
                }
            >
                <ProductEditContent params={params} />
            </Suspense>
        </div>
    );
}
