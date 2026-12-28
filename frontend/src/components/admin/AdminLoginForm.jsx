'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminLoginAction } from '@/actions/adminAuth';
import { setAdminClientToken } from '@/lib/axios';

export default function AdminLoginForm({ redirectTo = '/admin' }) {
    const router = useRouter();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        setFieldErrors({});
        setLoading(true);

        try {
            const result = await adminLoginAction({ email, password });

            if (!result.success) {
                setError(result.message || 'Đăng nhập thất bại.');
                if (result.errors) {
                    setFieldErrors(result.errors);
                }
                return;
            }

            if (result.token) {
                setAdminClientToken(result.token);
            }

            const target =
                typeof redirectTo === 'string' && redirectTo.startsWith('/admin')
                    ? redirectTo
                    : '/admin';

            router.push(target);
            router.refresh();
        } catch {
            setError('Đã xảy ra lỗi không mong muốn. Vui lòng thử lại.');
        } finally {
            setLoading(false);
        }
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {error}
                </div>
            )}

            <div>
                <label htmlFor="email" className="mb-1 block text-sm font-medium text-gray-700">
                    Email quản trị
                </label>
                <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@example.com"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-black"
                />
                {fieldErrors.email && (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.email[0]}</p>
                )}
            </div>

            <div>
                <label htmlFor="password" className="mb-1 block text-sm font-medium text-gray-700">
                    Mật khẩu
                </label>
                <div className="relative">
                    <input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Nhập mật khẩu"
                        className="w-full rounded-lg border border-gray-300 py-2 pr-16 pl-3 text-sm outline-none focus:border-black"
                    />
                    <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-2 flex items-center px-2 text-xs font-medium text-gray-600 hover:text-black"
                    >
                        {showPassword ? 'Ẩn' : 'Hiện'}
                    </button>
                </div>
                {fieldErrors.password && (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.password[0]}</p>
                )}
            </div>

            <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-black px-4 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
                {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </button>
        </form>
    );
}