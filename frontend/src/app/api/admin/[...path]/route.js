import { NextResponse } from 'next/server';
import { getAdminToken } from '@/actions/adminAuth';

const BACKEND_API_URL =
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://localhost:8000/api';

const ALLOWED_PREFIXES = new Set(['brands', 'categories', 'products', 'orders', 'users']);

async function proxyRequest(request, context) {
    const { path = [] } = await context.params;
    const segments = Array.isArray(path) ? path : [];

    if (segments.length === 0 || !ALLOWED_PREFIXES.has(segments[0])) {
        return NextResponse.json({ message: 'Not Found.' }, { status: 404 });
    }

    const token = await getAdminToken();
    if (!token) {
        return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
    }

    const targetUrl = new URL(`${BACKEND_API_URL}/admin/${segments.join('/')}`);
    const incomingUrl = new URL(request.url);
    incomingUrl.searchParams.forEach((value, key) => {
        targetUrl.searchParams.append(key, value);
    });

    const headers = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
    };

    const fetchOptions = {
        method: request.method,
        headers,
        cache: 'no-store',
    };

    if (request.method !== 'GET' && request.method !== 'HEAD') {
        const rawBody = await request.text();
        if (rawBody) {
            fetchOptions.body = rawBody;
        }
    }

    try {
        const backendRes = await fetch(targetUrl.toString(), fetchOptions);
        const text = await backendRes.text();

        let data;
        try {
            data = text ? JSON.parse(text) : {};
        } catch {
            data = { message: text || 'Invalid JSON response from backend.' };
        }

        return NextResponse.json(data, { status: backendRes.status });
    } catch {
        return NextResponse.json(
            { message: 'Không thể kết nối tới máy chủ backend.' },
            { status: 502 }
        );
    }
}

export async function GET(request, context) {
    return proxyRequest(request, context);
}

export async function POST(request, context) {
    return proxyRequest(request, context);
}

export async function PUT(request, context) {
    return proxyRequest(request, context);
}

export async function DELETE(request, context) {
    return proxyRequest(request, context);
}

