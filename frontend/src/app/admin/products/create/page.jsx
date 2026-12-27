import Link from 'next/link';
import ProductForm from '@/app/components/admin/ProductForm';

export default function CreateProductPage() {
    return (
        <div className="space-y-5">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-xl font-bold text-[#0F172A]">Thêm sản phẩm mới</h1>
                    <p className="text-sm text-[#64748B]">
                        Tạo bản ghi mới theo schema `products`
                    </p>
                </div>
                <Link
                    href="/admin/products"
                    className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                    Quay lại danh sách
                </Link>
            </div>

            <ProductForm mode="create" />
        </div>
    );
}