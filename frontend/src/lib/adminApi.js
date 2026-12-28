export class AdminApiError extends Error {
    constructor(message, status, errors = null) {
        super(message);
        this.name = 'AdminApiError';
        this.status = status;
        this.errors = errors;
    }
}

export async function adminFetch(path, options = {}) {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const res = await fetch(`/api/admin${normalizedPath}`, {
        ...options,
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        },
        cache: 'no-store',
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
        throw new AdminApiError(
            data?.message || `Yêu cầu thất bại (${res.status})`,
            res.status,
            data?.errors || null
        );
    }

    return data;
}

export async function fetchAllPages(path) {
    const separator = path.includes('?') ? '&' : '?';
    const firstPage = await adminFetch(`${path}${separator}page=1`, { method: 'GET' });

    const allItems = Array.isArray(firstPage?.data) ? [...firstPage.data] : [];
    const lastPage = Number(firstPage?.meta?.last_page || 1);

    for (let page = 2; page <= lastPage; page += 1) {
        const nextPage = await adminFetch(`${path}${separator}page=${page}`, {
            method: 'GET',
        });
        if (Array.isArray(nextPage?.data)) {
            allItems.push(...nextPage.data);
        }
    }

    return allItems;
}

