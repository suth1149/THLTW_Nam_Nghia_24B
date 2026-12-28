import Link from 'next/link';

export default function Header() {
    return (
        <header className="border-b border-[#E2E8F0] bg-white">
            <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
                <Link href="/" className="text-base font-bold text-[#0F172A]">
                    Store App
                </Link>
                <nav className="flex items-center gap-5 text-sm font-medium text-[#475569]">
                    <Link href="/" className="hover:text-[#0F172A]">
                        Trang chủ
                    </Link>
                    <Link href="/products" className="hover:text-[#0F172A]">
                        Sản phẩm
                    </Link>
                    <Link href="/cart" className="hover:text-[#0F172A]">
                        Giỏ hàng
                    </Link>
                    <Link href="/login" className="hover:text-[#0F172A]">
                        Đăng nhập
                    </Link>
                    <Link href="/register" className="hover:text-[#0F172A]">
                        Đăng ký
                    </Link>
                </nav>
            </div>
        </header>
    );
}

