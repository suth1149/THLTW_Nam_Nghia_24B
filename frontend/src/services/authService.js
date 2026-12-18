const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api";

const TOKEN_KEY = "auth_token";

export function setAuthToken(token) {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function getAuthToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

async function request(endpoint, options = {}) {
  const token = getAuthToken();

  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const error = new Error(data.message || "Có lỗi xảy ra");
    error.status = res.status;
    error.errors = data.errors || null;
    throw error;
  }

  return data;
}

export async function login(credentials) {
  const data = await request("/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });

  const token = data.token || data.access_token || data.data?.token;
  if (token) {
    setAuthToken(token);
  }

  return data;
}

export async function register(payload) {
  const data = await request("/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  const token = data.token || data.access_token || data.data?.token;
  if (token) {
    setAuthToken(token);
  }

  return data;
}

export async function getMe() {
  return request("/me", { method: "GET" });
}

export async function logout() {
  try {
    await request("/logout", { method: "POST" });
  } finally {
    setAuthToken(null);
  }
}