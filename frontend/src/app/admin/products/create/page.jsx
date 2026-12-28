import PageHeader from '@/components/admin/PageHeader';
import ProductForm from '@/components/admin/ProductForm';

export default function AdminProductCreatePage() {
    return (
        <div className="space-y-5 text-[#475569]">
            <PageHeader
                title="Thêm sản phẩm mới"
                description="Tạo mới sản phẩm trong hệ thống"
            />
            <ProductForm mode="create" />
        </div>
    );
}
