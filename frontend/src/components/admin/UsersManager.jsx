'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminFetch } from '@/lib/adminApi';

const ROLE_BADGE = {
    admin: 'bg-purple-50 text-purple-800 border-purple-200',
    staff: 'bg-sky-50 text-sky-800 border-sky-200',
    customer: 'bg-slate-100 text-slate-700 border-slate-200',
};

const STATUS_BADGE = {
    active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    inactive: 'bg-amber-50 text-amber-800 border-amber-200',
    banned: 'bg-rose-50 text-rose-800 border-rose-200',
};

export default function UsersManager() {
    const router = useRouter();
    const [users, setUsers] = useState([]);
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [page, setPage] = useState(1);
    const [searchInput, setSearchInput] = useState('');
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [forbidden, setForbidden] = useState(false);
    const [busyId, setBusyId] = useState(null);
    const [notice, setNotice] = useState('');

    useEffect(() => {
        const timer = setTimeout(() => {
            setSearch(searchInput.trim());
            setPage(1);
        }, 400);
        return () => clearTimeout(timer);
    }, [searchInput]);

    const loadUsers = useCallback(async () => {
        setLoading(true);
        setError('');
        setForbidden(false);
        try {
            const params = new URLSearchParams();
            params.set('page', String(page));
            if (search) params.set('search', search);
            if (roleFilter) params.set('role', roleFilter);
            if (statusFilter) params.set('status', statusFilter);

            const res = await adminFetch(`/users?${params.toString()}`, { method: 'GET' });
            setUsers(Array.isArray(res?.data) ? res.data : []);
            setMeta({
                current_page: Number(res?.meta?.current_page || 1),
                last_page: Number(res?.meta?.last_page || 1),
                total: Number(res?.meta?.total || 0),
            });
        } catch (err) {
            if (err?.status === 401) {
                router.push('/admin/login');
                return;
            }
            if (err?.status === 403) {
                setForbidden(true);
                setError('Bạn không có quyền');
                setUsers([]);
                return;
            }
            setError(err?.message || 'Không thể tải danh sách người dùng.');
            setUsers([]);
        } finally {
            setLoading(false);
        }
    }, [page, search, roleFilter, statusFilter, router]);

    useEffect(() => {
        loadUsers();
    }, [loadUsers]);

    async function handleUpdateUser(user, payload, confirmMessage) {
        if (!window.confirm(confirmMessage)) return;
        setNotice('');
        setError('');
        setBusyId(user.id);
        try {
            await adminFetch(`/users/${user.id}`, {
                method: 'PUT',
                body: JSON.stringify(payload),
            });
            setNotice(`Đã cập nhật tài khoản ${user.email}.`);
            await loadUsers();
        } catch (err) {
            if (err?.status === 401) {
                router.push('/admin/login');
                return;
            }
            if (err?.status === 403) {
                setError('Bạn không có quyền');
                return;
            }
            setError(err?.message || 'Không thể cập nhật tài khoản.');
        } finally {
            setBusyId(null);
        }
    }

    return (
        <div className="space-y-5 text-[#475569]">
            <div>
                <h1 className="text-xl font-bold text-[#0F172A]">Quản lý người dùng</h1>
                <p className="text-sm text-[#64748B]">
                    Phân quyền (role) và khóa/mở khóa tài khoản
                </p>
            </div>

            {notice && (
                <div className="rounded-xl border border-[#93C5FD] bg-[#BFDBFE]/50 px-4 py-2.5 text-sm text-[#1E3A8A]">
                    {notice}
                </div>
            )}

            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Tìm tên, email, số điện thoại..."
                    className="w-64 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                />
                <select
                    value={roleFilter}
                    onChange={(e) => {
                        setRoleFilter(e.target.value);
                        setPage(1);
                    }}
                    className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                >
                    <option value="">Mọi vai trò</option>
                    <option value="admin">admin</option>
                    <option value="staff">staff</option>
                    <option value="customer">customer</option>
                </select>
                <select
                    value={statusFilter}
                    onChange={(e) => {
                        setStatusFilter(e.target.value);
                        setPage(1);
                    }}
                    className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                >
                    <option value="">Mọi trạng thái</option>
                    <option value="active">active</option>
                    <option value="inactive">inactive</option>
                    <option value="banned">banned</option>
                </select>
            </div>

            {error && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    <span>{error}</span>
                    {!forbidden && (
                        <button
                            type="button"
                            onClick={loadUsers}
                            className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                            Thử lại
                        </button>
                    )}
                </div>
            )}

            <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
                <table className="w-full text-left text-sm">
                    <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
                            <th className="px-4 py-3 font-medium">ID</th>
                            <th className="px-4 py-3 font-medium">Người dùng</th>
                            <th className="px-4 py-3 font-medium">SĐT</th>
                            <th className="px-4 py-3 font-medium">Đơn hàng</th>
                            <th className="px-4 py-3 font-medium">Vai trò</th>
                            <th className="px-4 py-3 font-medium">Trạng thái</th>
                            <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                        {loading ? (
                            <tr>
                                <td colSpan={7} className="px-4 py-8 text-center text-[#64748B]">
                                    Đang tải...
                                </td>
                            </tr>
                        ) : users.length === 0 ? (
                            <tr>
                                <td colSpan={7} className="px-4 py-8 text-center text-[#64748B]">
                                    Không có người dùng nào phù hợp.
                                </td>
                            </tr>
                        ) : (
                            users.map((u) => {
                                const isBanned = u.status === 'banned';
                                const nextStatus = isBanned ? 'active' : 'banned';
                                return (
                                    <tr key={u.id} className="hover:bg-[#F8FAFC]/70">
                                        <td className="px-4 py-3 font-mono text-xs text-[#64748B]">
                                            #{u.id}
                                        </td>
                                        <td className="px-4 py-3">
                                            <p className="font-semibold text-[#0F172A]">{u.name}</p>
                                            <p className="text-xs text-[#64748B]">{u.email}</p>
                                        </td>
                                        <td className="px-4 py-3 text-xs">{u.phone || '—'}</td>
                                        <td className="px-4 py-3 text-xs">{u.orders_count ?? 0}</td>
                                        <td className="px-4 py-3">
                                            <select
                                                disabled={busyId === u.id}
                                                value={u.role}
                                                onChange={(e) =>
                                                    handleUpdateUser(
                                                        u,
                                                        { role: e.target.value },
                                                        `Đổi vai trò của ${u.email} sang "${e.target.value}"?`
                                                    )
                                                }
                                                className={`rounded-lg border px-2 py-1 text-xs font-medium ${
                                                    ROLE_BADGE[u.role] || ROLE_BADGE.customer
                                                }`}
                                            >
                                                <option value="admin">admin</option>
                                                <option value="staff">staff</option>
                                                <option value="customer">customer</option>
                                            </select>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span
                                                className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                                    STATUS_BADGE[u.status] || STATUS_BADGE.inactive
                                                }`}
                                            >
                                                {u.status}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-right text-xs">
                                            <button
                                                type="button"
                                                disabled={busyId === u.id}
                                                onClick={() =>
                                                    handleUpdateUser(
                                                        u,
                                                        { status: nextStatus },
                                                        isBanned
                                                            ? `Mở khóa tài khoản ${u.email}?`
                                                            : `Khóa tài khoản ${u.email}?`
                                                    )
                                                }
                                                className={`rounded-lg border px-2.5 py-1 font-medium disabled:opacity-50 ${
                                                    isBanned
                                                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                                        : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                                }`}
                                            >
                                                {isBanned ? 'Mở khóa' : 'Khóa'}
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>

            <div className="flex items-center justify-between text-xs text-[#64748B]">
                <span>
                    Trang {meta.current_page} / {meta.last_page} (Tổng: {meta.total})
                </span>
                <div className="inline-flex gap-2">
                    <button
                        type="button"
                        disabled={loading || meta.current_page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50"
                    >
                        Trước
                    </button>
                    <button
                        type="button"
                        disabled={loading || meta.current_page >= meta.last_page}
                        onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
                        className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50"
                    >
                        Sau
                    </button>
                </div>
            </div>
        </div>
    );
}
