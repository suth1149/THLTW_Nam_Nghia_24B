"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { login } from "@/services/authService";
import Image from "next/image";

function EyeIcon({ open }) {
  if (open) {
    return (
      <svg
        className="h-4 w-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    );
  }

  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
      <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
      <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
      <path d="m2 2 20 20" />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const canSubmit =
    !loading && email.trim().length > 0 && email.includes("@") && password.length > 0;

  async function handleLoginSubmit(e) {
    e.preventDefault();
    setError("");

    if (!email.trim() || !email.includes("@")) {
      setError("Vui lòng nhập địa chỉ email hợp lệ.");
      return;
    }

    if (!password) {
      setError("Vui lòng nhập mật khẩu.");
      return;
    }

    setLoading(true);

    try {
      await login({
        email: email.trim(),
        password,
      });

      router.push("/");
      router.refresh();
    } catch (err) {
      setError(
        err.message || "Email hoặc mật khẩu không chính xác. Vui lòng thử lại."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleGoogleLogin() {
    // Sau này bạn gắn endpoint OAuth Google của Laravel vào đây, ví dụ:
    // window.location.href = `${process.env.NEXT_PUBLIC_API_URL}/auth/google/redirect`;
    setError("Tính năng đăng nhập bằng Google đang được tích hợp ở backend.");
  }

  return (
    <div className="min-h-screen bg-[#f5f5f5] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-[420px] bg-white rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-neutral-100 px-8 py-10">
        {/* Logo & Tên trang web */}
        <div className="flex flex-col items-center text-center mb-8">
          <Image
            src="/logo.png"
            alt="musical instruments logo"
            width={96}
            height={96}
            className="h-24 w-auto object-contain mb-3"
          />
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
            musical instruments
          </h1>
        </div>

        {/* Nút Tiếp tục với Google */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          className="w-full h-12 rounded-xl bg-[#efefef] hover:bg-[#e5e5e5] transition flex items-center justify-center gap-3 text-sm font-semibold text-neutral-900 cursor-pointer"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
            />
          </svg>
          <span>Tiếp tục với Google</span>
        </button>

        {/* Đường kẻ phân cách "Hoặc" */}
        <div className="my-6 flex items-center gap-4">
          <div className="h-px flex-1 bg-neutral-200" />
          <span className="text-xs font-medium text-neutral-500">Hoặc</span>
          <div className="h-px flex-1 bg-neutral-200" />
        </div>

        {/* Thông báo lỗi */}
        {error && (
          <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}

        {/* Form đăng nhập 1 bước */}
        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Nhập địa chỉ email"
            className="w-full h-12 rounded-xl border border-neutral-300 px-4 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-800 focus:outline-none transition"
          />

          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu"
              className="w-full h-12 rounded-xl border border-neutral-300 pl-4 pr-11 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-800 focus:outline-none transition"
            />
            <button
              type="button"
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-900 cursor-pointer"
            >
              <EyeIcon open={showPassword} />
            </button>
          </div>

          <button
            type="submit"
            disabled={!canSubmit}
            className={`w-full h-12 rounded-xl text-sm font-semibold text-white transition ${
              canSubmit
                ? "bg-neutral-900 hover:bg-neutral-800 cursor-pointer"
                : "bg-[#888888] cursor-not-allowed"
            }`}
          >
            {loading ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>
        </form>

        {/* Các liên kết điều hướng phía dưới */}
        <div className="mt-6 flex flex-col items-center gap-2.5 text-center">
          <Link
            href="/"
            className="text-sm text-neutral-500 hover:text-neutral-800 underline underline-offset-4 transition"
          >
            Quay lại và tiếp tục mua hàng
          </Link>
          <p className="text-xs text-neutral-500">
            Chưa có tài khoản?{" "}
            <Link
              href="/register"
              className="font-semibold text-neutral-900 hover:underline"
            >
              Đăng ký ngay
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}