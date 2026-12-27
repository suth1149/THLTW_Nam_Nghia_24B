'use client';

import { useMemo, useState } from 'react';

const INITIAL_USERS = [
    {
        id: 1,
        name: 'Phạm Dương Nhật Nam',
        email: 'admin@example.com',
        email_verified_at: '2026-11-01 08:00:00',
        phone: '0909123456',
        avatar: '',
        role: 'admin',
        status: 'active',
        created_at: '2026-11-01 07:55:00',
        updated_at: '2026-12-20 10:15:00',
    },
    {
        id: 2,
        name: 'Nguyễn Minh Anh',
        email: 'minhanh@example.com',
        email_verified_at: '2026-12-03 14:20:00',
        phone: '0912345678',
        avatar: '',
        role: 'customer',
        status: 'active',
        created_at: '2026-12-03 14:10:00',
        updated_at: '2026-12-18 09:30:00',
    },
    {
        id: 3,
        name: 'Trần Gia Huy',
        email: 'giahuy@example.com',
        email_verified_at: null,
        phone: '0987654321',
        avatar: '',
        role: 'staff',
        status: 'inactive',
        created_at: '2026-12-10 16:00:00',
        updated_at: '2026-12-22 11:45:00',
    },
];

const EMPTY_FORM = {
    id: null,
    name: '',
    email: '',
    password: '',
    phone: '',
    avatar: '',
    role: 'customer',
    status: 'active',
    verify_email: false,
};

const ROLE_BADGE = {
    admin: 'bg-[#BFDBFE] text-[#1E3A8A] border-[#93C5FD]',
    staff: 'bg-sky-50 text-sky-800 border-sky-200',
    customer: 'bg-slate-100 text-slate-700 border-slate-200',
};

const STATUS_BADGE = {
    active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    inactive: 'bg-amber-50 text-amber-800 border-amber-200',
    banned: 'bg-rose-50 text-rose-700 border-rose-200',
};

function nowSql() {
    return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function getInitials(name = '') {
    return (
        name
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(-2)
            .map((part) => part[0]?.toUpperCase())
            .join('') || 'U'
    );
}

export default function UsersManager({
    initialUsers = INITIAL_USERS,
    apiBaseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api',
}) {
    const [users, setUsers] = useState(initialUsers);
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [verifiedFilter, setVerifiedFilter] = useState('all');

    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState('');

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return users.filter((u) => {
            if (roleFilter !== 'all' && u.role !== roleFilter) return false;
            if (statusFilter !== 'all' && u.status !== statusFilter) return false;
            if (verifiedFilter === 'verified' && !u.email_verified_at) return false;
            if (verifiedFilter === 'unverified' && u.email_verified_at) return false;
            if (!q) return true;
            return (
                u.name?.toLowerCase().includes(q) ||
                u.email?.toLowerCase().includes(q) ||
                u.phone?.toLowerCase().includes(q) ||
                String(u.id).includes(q)
            );
        });
    }, [users, search, roleFilter, statusFilter, verifiedFilter]);

    function openCreate() {
        setForm(EMPTY_FORM);
        setModalOpen(true);
    }

    function openEdit(user) {
        setForm({
            id: user.id,
            name: user.name ?? '',
            email: user.email ?? '',
            password: '',
            phone: user.phone ?? '',
            avatar: user.avatar ?? '',
            role: user.role ?? 'customer',
            status: user.status ?? 'active',
            verify_email: Boolean(user.email_verified_at),
        });
        setModalOpen(true);
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setNotice('');

        const timestamp = nowSql();
        const isEdit = Boolean(form.id);
        const payload = {
            name: form.name.trim(),
            email: form.email.trim(),
            phone: form.phone.trim(),
            avatar: form.avatar.trim(),
            role: form.role,
            status: form.status,
            verify_email: Boolean(form.verify_email),
        };
        if (form.password.trim()) {
            payload.password = form.password.trim();
        }

        setSaving(true);
        try {
            const url = isEdit
                ? `${apiBaseUrl}/admin/users/${form.id}`
                : `${apiBaseUrl}/admin/users`;

            const res = await fetch(url, {
                method: isEdit ? 'PUT' : 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify(payload),
            }).catch(() => null);

            const currentUser = users.find((u) => u.id === form.id);
            const nextVerifiedAt = form.verify_email
                ? currentUser?.email_verified_at || timestamp
                : null;

            if (res?.ok) {
                const json = await res.json().catch(() => null);
                const saved = json?.data ?? {
                    ...payload,
                    id: form.id,
                    email_verified_at: nextVerifiedAt,
                    updated_at: timestamp,
                };
                setUsers((prev) =>
                    isEdit
                        ? prev.map((u) => (u.id === form.id ? { ...u, ...saved } : u))
                        : [
                            {
                                ...saved,
                                id: saved.id ?? Date.now(),
                                created_at: saved.created_at ?? timestamp,
                                updated_at: saved.updated_at ?? timestamp,
                            },
                            ...prev,
                        ]
                );
                setNotice(isEdit ? 'Đã cập nhật người dùng.' : 'Đã tạo người dùng mới.');
            } else {
                setUsers((prev) => {
                    if (isEdit) {
                        return prev.map((u) =>
                            u.id === form.id
                                ? {
                                    ...u,
                                    name: payload.name,
                                    email: payload.email,
                                    phone: payload.phone,
                                    avatar: payload.avatar,
                                    role: payload.role,
                                    status: payload.status,
                                    email_verified_at: nextVerifiedAt,
                                    updated_at: timestamp,
                                }
                                : u
                        );
                    }
                    const nextId = Math.max(0, ...prev.map((u) => Number(u.id) || 0)) + 1;
                    return [
                        {
                            id: nextId,
                            name: payload.name,
                            email: payload.email,
                            phone: payload.phone,
                            avatar: payload.avatar,
                            role: payload.role,
                            status: payload.status,
                            email_verified_at: nextVerifiedAt,
                            created_at: timestamp,
                            updated_at: timestamp,
                        },
                        ...prev,
                    ];
                });
                setNotice('Đã lưu cục bộ (chưa kết nối hoặc API chưa phản hồi).');
            }
            setModalOpen(false);
        } finally {
            setSaving(false);
        }
    }

    async function handleToggleStatus(user) {
        const nextStatus = user.status === 'active' ? 'inactive' : 'active';
        const timestamp = nowSql();

        await fetch(`${apiBaseUrl}/admin/users/${user.id}/status`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify({ status: nextStatus }),
        }).catch(() => null);

        setUsers((prev) =>
            prev.map((u) =>
                u.id === user.id ? { ...u, status: nextStatus, updated_at: timestamp } : u
            )
        );
        setNotice(`Đã chuyển trạng thái #${user.id} sang ${nextStatus}.`);
    }

    return (
        <div className="space-y-5 text-[#475569]">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-bold text-[#0F172A]">Quản lý người dùng</h1>
                    <p className="text-sm text-[#64748B]">
                        Quản lý tài khoản (`name`, `email`, `phone`, `role`, `status`, xác thực email) — ẩn `password` &amp; `remember_token`
                    </p>
                </div>
                <button
                    type="button"
                    onClick={openCreate}
                    className="rounded-xl bg-[#0F172A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E293B]"
                >
                    + Thêm người dùng
                </button>
            </div>

            {notice && (
                <div className="rounded-xl border border-[#93C5FD] bg-[#BFDBFE]/50 px-4 py-2.5 text-sm text-[#1E3A8A]">
                    {notice}
                </div>
            )}

            {/* Bộ lọc */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="flex flex-wrap items-center gap-2">
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Tìm tên, email, SĐT, ID..."
                        className="w-60 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                    />
                    <select
                        value={roleFilter}
                        onChange={(e) => setRoleFilter(e.target.value)}
                        className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                    >
                        <option value="all">Mọi vai trò</option>
                        <option value="admin">admin</option>
                        <option value="staff">staff</option>
                        <option value="customer">customer</option>
                    </select>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                    >
                        <option value="all">Mọi trạng thái</option>
                        <option value="active">active</option>
                        <option value="inactive">inactive</option>
                        <option value="banned">banned</option>
                    </select>
                    <select
                        value={verifiedFilter}
                        onChange={(e) => setVerifiedFilter(e.target.value)}
                        className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                    >
                        <option value="all">Xác thực email</option>
                        <option value="verified">Đã xác thực</option>
                        <option value="unverified">Chưa xác thực</option>
                    </select>
                </div>
            </div>

            {/* Bảng */}
            <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
                <table className="w-full text-left text-sm">
                    <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
                            <th className="px-4 py-3 font-medium">ID</th>
                            <th className="px-4 py-3 font-medium">Người dùng</th>
                            <th className="px-4 py-3 font-medium">Liên hệ</th>
                            <th className="px-4 py-3 font-medium">Vai trò</th>
                            <th className="px-4 py-3 font-medium">Trạng thái</th>
                            <th className="px-4 py-3 font-medium">Email verified</th>
                            <th className="px-4 py-3 font-medium">Thời gian</th>
                            <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                        {filtered.length === 0 ? (
                            <tr>
                                <td colSpan={8} className="px-4 py-8 text-center text-[#64748B]">
                                    Không có người dùng nào phù hợp.
                                </td>
                            </tr>
                        ) : (
                            filtered.map((user) => (
                                <tr key={user.id} className="hover:bg-[#F8FAFC]/70">
                                    <td className="px-4 py-3 font-mono text-xs text-[#64748B]">
                                        #{user.id}
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-3">
                                            {user.avatar ? (
                                                <img
                                                    src={user.avatar}
                                                    alt={user.name}
                                                    className="h-9 w-9 shrink-0 rounded-full border border-[#E2E8F0] object-cover"
                                                />
                                            ) : (
                                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#BFDBFE] text-xs font-bold text-[#1E3A8A]">
                                                    {getInitials(user.name)}
                                                </div>
                                            )}
                                            <div className="min-w-0">
                                                <p className="truncate font-semibold text-[#0F172A]">
                                                    {user.name}
                                                </p>
                                                <p className="truncate text-xs text-[#64748B]">
                                                    {user.email}
                                                </p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-xs text-[#0F172A]">
                                        {user.phone || '—'}
                                    </td>
                                    <td className="px-4 py-3">
                                        <span
                                            className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${ROLE_BADGE[user.role] || ROLE_BADGE.customer
                                                }`}
                                        >
                                            {user.role}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span
                                            className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[user.status] || STATUS_BADGE.inactive
                                                }`}
                                        >
                                            {user.status}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-xs">
                                        {user.email_verified_at ? (
                                            <span className="text-emerald-700">
                                                {user.email_verified_at}
                                            </span>
                                        ) : (
                                            <span className="text-[#94A3B8]">Chưa xác thực</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-[#64748B]">
                                        <p>Sửa: {user.updated_at || '—'}</p>
                                        <p>Tạo: {user.created_at || '—'}</p>
                                    </td>
                                    <td className="px-4 py-3 text-right text-xs">
                                        <div className="inline-flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => openEdit(user)}
                                                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                                            >
                                                <i className="fa-solid fa-pen-to-square" aria-hidden="true" />
                                                <span>Sửa</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleToggleStatus(user)}
                                                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-medium text-[#475569] hover:bg-slate-100"
                                            >
                                                {user.status === 'active' ? 'Khóa' : 'Mở'}
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Modal Thêm / Sửa */}
            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
                    <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-lg font-bold text-[#0F172A]">
                                {form.id ? `Sửa người dùng #${form.id}` : 'Thêm người dùng mới'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                className="rounded-lg px-2 py-1 text-sm text-[#64748B] hover:bg-[#F8FAFC]"
                            >
                                Đóng
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                                        Họ tên (`name`) *
                                    </label>
                                    <input
                                        required
                                        type="text"
                                        value={form.name}
                                        onChange={(e) =>
                                            setForm((prev) => ({ ...prev, name: e.target.value }))
                                        }
                                        className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                                        Email (`email`) *
                                    </label>
                                    <input
                                        required
                                        type="email"
                                        value={form.email}
                                        onChange={(e) =>
                                            setForm((prev) => ({ ...prev, email: e.target.value }))
                                        }
                                        className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                                        Số điện thoại (`phone`)
                                    </label>
                                    <input
                                        type="text"
                                        value={form.phone}
                                        onChange={(e) =>
                                            setForm((prev) => ({ ...prev, phone: e.target.value }))
                                        }
                                        className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                                        Mật khẩu {form.id ? '(để trống nếu giữ nguyên)' : '*'}
                                    </label>
                                    <input
                                        type="password"
                                        required={!form.id}
                                        value={form.password}
                                        onChange={(e) =>
                                            setForm((prev) => ({ ...prev, password: e.target.value }))
                                        }
                                        className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                                        Vai trò (`role`)
                                    </label>
                                    <select
                                        value={form.role}
                                        onChange={(e) =>
                                            setForm((prev) => ({ ...prev, role: e.target.value }))
                                        }
                                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
                                    >
                                        <option value="customer">customer</option>
                                        <option value="staff">staff</option>
                                        <option value="admin">admin</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                                        Trạng thái (`status`)
                                    </label>
                                    <select
                                        value={form.status}
                                        onChange={(e) =>
                                            setForm((prev) => ({ ...prev, status: e.target.value }))
                                        }
                                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
                                    >
                                        <option value="active">active</option>
                                        <option value="inactive">inactive</option>
                                        <option value="banned">banned</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                                    Ảnh đại diện (`avatar` URL)
                                </label>
                                <input
                                    type="text"
                                    value={form.avatar}
                                    onChange={(e) =>
                                        setForm((prev) => ({ ...prev, avatar: e.target.value }))
                                    }
                                    placeholder="https://..."
                                    className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
                                />
                            </div>

                            <label className="inline-flex items-center gap-2 text-sm font-medium text-[#0F172A]">
                                <input
                                    type="checkbox"
                                    checked={form.verify_email}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            verify_email: e.target.checked,
                                        }))
                                    }
                                    className="h-4 w-4 rounded border-[#CBD5E1]"
                                />
                                Đánh dấu đã xác thực email (`email_verified_at`)
                            </label>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-medium text-[#475569]"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="rounded-xl bg-[#0F172A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60"
                                >
                                    {saving ? 'Đang lưu...' : 'Lưu người dùng'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}