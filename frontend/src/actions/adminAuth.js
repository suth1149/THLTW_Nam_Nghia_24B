'use server';

import { cookies } from 'next/headers';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api';
const ADMIN_TOKEN_COOKIE = 'admin_token';

async function setAdminCookie(token) {
    const cookieStore = await cookies();
    cookieStore.set(ADMIN_TOKEN_COOKIE, token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
    });
}

export async function adminLoginAction(payload) {
    try {
        const res = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
            },
            body: JSON.stringify(payload),
            cache: 'no-store',
        });

        const data = await res.json().catch(() => ({}));

        if (res.status === 422) {
            return {
                success: false,
                message: data.message || 'Dữ liệu đăng nhập chưa hợp lệ.',
                errors: data.errors,
            };
        }

        if (!res.ok) {
            return {
                success: false,
                message: data.message || 'Email hoặc mật khẩu không đúng.',
            };
        }

        const token =
            data.access_token ??
            data.token ??
            data.data?.access_token ??
            data.data?.token;
        const user = data.user ?? data.data?.user;

        if (!token) {
            return {
                success: false,
                message: 'Phản hồi từ server thiếu token xác thực.',
            };
        }

        // Kiểm tra quyền role (tùy backend lưu 'admin' hay số 1)
        if (user?.role && user.role !== 'admin') {
            return {
                success: false,
                message: 'Tài khoản này không có quyền truy cập trang quản trị.',
            };
        }


        if (
            user?.status !== undefined &&
            user.status !== 'active' &&
            user.status !== 1 &&
            user.status !== true
        ) {
            return {
                success: false,
                message: 'Tài khoản đã bị khóa hoặc chưa kích hoạt.',
            };
        }

        await setAdminCookie(token);
        return { success: true, message: 'Đăng nhập thành công.', user };
    } catch {
        return {
            success: false,
            message: 'Không thể kết nối tới máy chủ. Vui lòng thử lại.',
        };
    }
}

export async function adminLogoutAction() {
    const cookieStore = await cookies();
    cookieStore.delete(ADMIN_TOKEN_COOKIE);
}

export async function getAdminToken() {
    const cookieStore = await cookies();
    return cookieStore.get(ADMIN_TOKEN_COOKIE)?.value || null;
}