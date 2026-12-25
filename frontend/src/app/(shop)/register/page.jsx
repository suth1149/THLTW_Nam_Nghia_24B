"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";
const RESEND_COOLDOWN_SECONDS = 60;

function isValidGmail(value) {
  const normalized = value.trim().toLowerCase();
  return /^[a-z0-9]+([._+-][a-z0-9]+)*@gmail\.com$/.test(normalized);
}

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

export default function RegisterPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [otp, setOtp] = useState("");

  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [infoMessage, setInfoMessage] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [sendingOtp, setSendingOtp] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  function validateFormBeforeOtp() {
    const nextErrors = {};
    if (!name.trim()) {
      nextErrors.name = ["Vui lòng nhập họ và tên."];
    }
    if (!email.trim()) {
      nextErrors.email = ["Vui lòng nhập địa chỉ Gmail."];
    } else if (!isValidGmail(email)) {
      nextErrors.email = [
        "Vui lòng nhập đúng địa chỉ @gmail.com (ví dụ: tenban@gmail.com).",
      ];
    }
    if (password.length < 8) {
      nextErrors.password = ["Mật khẩu tối thiểu 8 ký tự."];
    }
    if (password !== passwordConfirmation) {
      nextErrors.password_confirmation = ["Mật khẩu xác nhận không khớp."];
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return false;
    }
    return true;
  }

  async function requestRegisterOtp({ isResend = false } = {}) {
    setError("");
    setInfoMessage("");
    setFieldErrors({});

    if (!validateFormBeforeOtp()) {
      return;
    }

    const targetEmail = email.trim().toLowerCase();
    setSendingOtp(true);

    try {
      const res = await fetch(`${API_URL}/auth/send-register-otp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          email: targetEmail,
          password,
          password_confirmation: passwordConfirmation,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.errors) {
          setFieldErrors(data.errors);
        }
        throw new Error(data.message || "Không thể gửi mã OTP. Vui lòng thử lại.");
      }

      setOtpSent(true);
      setCooldown(
        data.expires_in && data.expires_in <= 60
          ? data.expires_in
          : RESEND_COOLDOWN_SECONDS
      );
      setInfoMessage(
        isResend
          ? `Đã gửi lại mã OTP mới tới ${targetEmail}.`
          : `Mã OTP xác thực đã được gửi tới ${targetEmail}.`
      );
    } catch (err) {
      setError(err.message || "Không thể gửi mã OTP.");
    } finally {
      setSendingOtp(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setInfoMessage("");
    setFieldErrors({});

    if (!otpSent) {
      await requestRegisterOtp({ isResend: false });
      return;
    }

    if (!validateFormBeforeOtp()) {
      return;
    }

    if (!/^\d{6}$/.test(otp.trim())) {
      setFieldErrors({ otp: ["Mã OTP phải gồm 6 chữ số."] });
      return;
    }

    const targetEmail = email.trim().toLowerCase();
    setSubmitting(true);

    try {
      const res = await fetch(`${API_URL}/auth/verify-register-otp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          email: targetEmail,
          otp: otp.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.errors) {
          setFieldErrors(data.errors);
        }
        throw new Error(data.message || "Mã OTP không đúng hoặc đăng ký thất bại.");
      }

      if (data.access_token) {
        localStorage.setItem("auth_token", data.access_token);
      }
      if (data.user) {
        localStorage.setItem("auth_user", JSON.stringify(data.user));
      }

      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err.message || "Mã OTP không đúng hoặc đăng ký thất bại.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f5f5] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-[420px] bg-white rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-neutral-100 px-8 py-9">
        {/* Logo & Tên trang web */}
        <div className="flex flex-col items-center text-center mb-6">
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
          <p className="text-xs text-neutral-500 mt-1">
            Tạo tài khoản mới và xác thực email qua OTP
          </p>
        </div>

        {/* Thông báo gửi OTP */}
        {infoMessage && (
          <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-700">
            {infoMessage}
          </div>
        )}

        {/* Thông báo lỗi chung */}
        {error && (
          <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Họ và tên"
              className="w-full h-11 rounded-xl border border-neutral-300 px-4 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-800 focus:outline-none transition"
            />
            {fieldErrors.name?.[0] && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.name[0]}</p>
            )}
          </div>

          <div>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (otpSent) {
                  setOtpSent(false);
                  setOtp("");
                  setInfoMessage("");
                }
              }}
              placeholder="Nhập địa chỉ Gmail (@gmail.com)"
              className="w-full h-11 rounded-xl border border-neutral-300 px-4 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-800 focus:outline-none transition"
            />
            {fieldErrors.email?.[0] && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.email[0]}</p>
            )}

            {/* Nhập OTP + Gửi lại OTP ngay dưới ô email */}
            {otpSent && (
              <div className="mt-2.5 space-y-1.5">
                <input
                  id="otp"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  placeholder="Nhập mã OTP (6 số)"
                  className="w-full h-11 rounded-xl border border-neutral-300 px-4 text-sm tracking-[0.25em] font-semibold text-neutral-900 placeholder:tracking-normal placeholder:font-normal placeholder:text-neutral-400 focus:border-neutral-800 focus:outline-none transition"
                />
                {fieldErrors.otp?.[0] && (
                  <p className="text-xs text-red-600">{fieldErrors.otp[0]}</p>
                )}

                <div className="flex items-center justify-between text-xs text-neutral-500 px-0.5">
                  <span>Không nhận được mã?</span>
                  <button
                    type="button"
                    onClick={() => requestRegisterOtp({ isResend: true })}
                    disabled={cooldown > 0 || sendingOtp}
                    className="font-semibold text-neutral-900 hover:underline disabled:text-neutral-400 disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
                  >
                    {sendingOtp
                      ? "Đang gửi lại..."
                      : cooldown > 0
                      ? `Gửi lại OTP (${cooldown}s)`
                      : "Gửi lại OTP"}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mật khẩu (tối thiểu 8 ký tự)"
                className="w-full h-11 rounded-xl border border-neutral-300 pl-4 pr-11 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-800 focus:outline-none transition"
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
            {fieldErrors.password?.[0] && (
              <p className="mt-1 text-xs text-red-600">
                {fieldErrors.password[0]}
              </p>
            )}
          </div>

          <div>
            <div className="relative">
              <input
                id="password_confirmation"
                name="password_confirmation"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                value={passwordConfirmation}
                onChange={(e) => setPasswordConfirmation(e.target.value)}
                placeholder="Xác nhận mật khẩu"
                className="w-full h-11 rounded-xl border border-neutral-300 pl-4 pr-11 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-800 focus:outline-none transition"
              />
              <button
                type="button"
                aria-label={
                  showConfirmPassword
                    ? "Ẩn xác nhận mật khẩu"
                    : "Hiện xác nhận mật khẩu"
                }
                aria-pressed={showConfirmPassword}
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-900 cursor-pointer"
              >
                <EyeIcon open={showConfirmPassword} />
              </button>
            </div>
            {fieldErrors.password_confirmation?.[0] && (
              <p className="mt-1 text-xs text-red-600">
                {fieldErrors.password_confirmation[0]}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={sendingOtp || submitting || (otpSent && otp.length < 6)}
            className="w-full h-11 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:bg-[#888888] text-white text-sm font-semibold transition cursor-pointer disabled:cursor-not-allowed mt-1"
          >
            {sendingOtp
              ? "Đang gửi mã OTP..."
              : submitting
              ? "Đang xác thực & đăng ký..."
              : otpSent
              ? "Xác nhận OTP & Đăng ký"
              : "Gửi mã OTP"}
          </button>
        </form>

        {/* Điều hướng */}
        <div className="mt-6 flex flex-col items-center gap-2 text-center">
          <p className="text-xs text-neutral-500">
            Đã có tài khoản?{" "}
            <Link
              href="/login"
              className="font-semibold text-neutral-900 hover:underline"
            >
              Đăng nhập ngay
            </Link>
          </p>
          <Link
            href="/"
            className="text-xs text-neutral-500 hover:text-neutral-800 underline underline-offset-4 transition"
          >
            Quay lại và tiếp tục mua hàng
          </Link>
        </div>
      </div>
    </div>
  );
}