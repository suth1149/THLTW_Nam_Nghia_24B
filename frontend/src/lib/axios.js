import axios from "axios";

const api = axios.create({
    baseURL: process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api",
    headers: {
        Accept: "application/json",
    },
    timeout: 10000,
});

api.interceptors.request.use((config) => {
    if (typeof window !== "undefined") {
        const token =
            localStorage.getItem("admin_token") || localStorage.getItem("auth_token");
        if (token && !config.headers?.Authorization) {
            config.headers = {
                ...config.headers,
                Authorization: `Bearer ${token}`,
            };
        }
    }
    return config;
});

export function setAdminClientToken(token) {
    if (typeof window === "undefined") return;
    if (token) {
        localStorage.setItem("admin_token", token);
        localStorage.removeItem("auth_token");
    }
}

export function clearAdminClientTokens() {
    if (typeof window === "undefined") return;
    localStorage.removeItem("admin_token");
    localStorage.removeItem("auth_token");
}

export default api;

export function getErrorMessage(error) {
    if (error?.response) {
        if (error.response.status === 401) {
            return "Phiên đăng nhập hết hạn hoặc thiếu token xác thực (401).";
        }
        return error.response.data?.message || `Lỗi ${error.response.status}`;
    }

    return "Không kết nối được API. Kiểm tra backend Laravel đã chạy chưa.";
}

export function getFieldErrors(error) {
    const errors = error?.response?.data?.errors || {};
    return Object.fromEntries(
        Object.entries(errors).map(([field, list]) => [
            field,
            Array.isArray(list) ? list[0] : String(list),
        ])
    );
}