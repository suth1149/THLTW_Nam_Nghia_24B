import { Suspense } from 'react';
import AdminLoginForm from '../../components/admin/AdminLoginForm';

export const metadata = {
    title: 'Đăng nhập Admin',
};

async function LoginContent({ searchParams }) {
    const resolvedParams = searchParams ? await searchParams : {};
    const nextPath =
        typeof resolvedParams?.next === 'string' && resolvedParams.next.startsWith('/admin')
            ? resolvedParams.next
            : '/admin';

    return <AdminLoginForm redirectTo={nextPath} />;
}

export default function AdminLoginPage({ searchParams }) {
    return (
        <main className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
            <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                <h1 className="mb-1 text-xl font-bold text-gray-900">Đăng nhập Admin</h1>
                <Suspense fallback={<div className="py-4 text-sm text-gray-500">Đang tải...</div>}>
                    <LoginContent searchParams={searchParams} />
                </Suspense>
            </div>
        </main>
    );
}