import { Suspense } from 'react';

async function ProductDetailContent({ params }) {
    const { slug } = await params;
    return (
        <h1 className="text-2xl font-bold text-[#0F172A]">Chi tiết sản phẩm: {slug}</h1>
    );
}

export default function ProductDetailPage({ params }) {
    return (
        <div className="mx-auto max-w-6xl px-4 py-10">
            <Suspense fallback={<h1 className="text-2xl font-bold text-[#0F172A]">Chi tiết sản phẩm</h1>}>
                <ProductDetailContent params={params} />
            </Suspense>
            <p className="mt-2 text-sm text-[#64748B]">Đang phát triển</p>
        </div>
    );
}
