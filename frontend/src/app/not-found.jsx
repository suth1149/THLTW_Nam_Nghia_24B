import Link from 'next/link';

export default function NotFound() {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 text-center">
            <h1 className="text-4xl font-bold text-[#0F172A]">404</h1>
            <p className="mt-2 text-sm text-[#64748B]">Trang bạn tìm không tồn tại.</p>
            <Link
                href="/"
                className="mt-4 rounded-xl bg-[#0F172A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E293B]"
            >
                Về trang chủ
            </Link>
        </div>
    );
}

