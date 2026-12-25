// "use client";

// import { useEffect, useRef, useState } from "react";
// import Link from "next/link";
// import { useRouter } from "next/navigation";
// import Image from "next/image";

// const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

// function getInitials(name = "") {
//     const parts = name.trim().split(/\s+/).filter(Boolean);
//     if (parts.length === 0) return "U";
//     if (parts.length === 1) return parts[0][0].toUpperCase();
//     return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
// }

// export default function HomePage() {
//     const router = useRouter();
//     const menuRef = useRef(null);

//     const [user, setUser] = useState(null);
//     const [menuOpen, setMenuOpen] = useState(false);

//     useEffect(() => {
//         try {
//             const token =
//                 localStorage.getItem("auth_token") || localStorage.getItem("token");
//             const rawUser =
//                 localStorage.getItem("auth_user") || localStorage.getItem("user");
//             if (token && rawUser) {
//                 setUser(JSON.parse(rawUser));
//             }
//         } catch {
//             setUser(null);
//         }
//     }, []);

//     useEffect(() => {
//         function handleClickOutside(e) {
//             if (menuRef.current && !menuRef.current.contains(e.target)) {
//                 setMenuOpen(false);
//             }
//         }
//         document.addEventListener("mousedown", handleClickOutside);
//         return () => document.removeEventListener("mousedown", handleClickOutside);
//     }, []);

//     async function handleLogout() {
//         const token =
//             localStorage.getItem("auth_token") || localStorage.getItem("token");
//         try {
//             if (token) {
//                 await fetch(`${API_URL}/logout`, {
//                     method: "POST",
//                     headers: {
//                         Accept: "application/json",
//                         Authorization: `Bearer ${token}`,
//                     },
//                 });
//             }
//         } catch {
//             // Bỏ qua lỗi mạng khi đăng xuất
//         } finally {
//             localStorage.removeItem("auth_token");
//             localStorage.removeItem("auth_user");
//             localStorage.removeItem("token");
//             localStorage.removeItem("user");
//             setUser(null);
//             setMenuOpen(false);
//             router.refresh();
//         }
//     }

//     return (
//         <div className="min-h-screen bg-[#f5f5f5] text-neutral-900">
//             <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-neutral-200">
//                 <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
//                     <Link href="/" className="flex items-center gap-2.5 shrink-0">
//                         <Image
//                             src="/logo.png"
//                             alt="musical instruments logo"
//                             width={40}
//                             height={40}
//                             className="h-9 w-auto object-contain"
//                         />
//                         <span className="text-lg font-bold tracking-tight hidden sm:inline">
//                             musical instruments
//                         </span>
//                     </Link>

//                     <nav className="flex items-center gap-2 sm:gap-3 shrink-0">
//                         {user ? (
//                             <div className="relative" ref={menuRef}>
//                                 <button
//                                     type="button"
//                                     onClick={() => setMenuOpen((prev) => !prev)}
//                                     aria-expanded={menuOpen}
//                                     aria-label="Mở menu tài khoản"
//                                     className="h-10 w-10 rounded-full bg-neutral-900 text-white text-sm font-semibold flex items-center justify-center overflow-hidden hover:bg-neutral-800 transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-neutral-400"
//                                 >
//                                     {user.avatar ? (
//                                         <img
//                                             src={user.avatar}
//                                             alt={user.name || user.fullname || "Avatar"}
//                                             className="h-full w-full object-cover"
//                                         />
//                                     ) : (
//                                         <span>
//                                             {getInitials(
//                                                 user.name || user.fullname || user.username || user.email
//                                             )}
//                                         </span>
//                                     )}
//                                 </button>

//                                 {menuOpen && (
//                                     <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-neutral-200 shadow-lg py-2 z-40">
//                                         <div className="px-4 py-2 border-b border-neutral-100">
//                                             <p className="text-sm font-semibold text-neutral-900 truncate">
//                                                 {user.name || user.fullname || user.username || "Tài khoản"}
//                                             </p>
//                                             {user.email && (
//                                                 <p className="text-xs text-neutral-500 truncate">
//                                                     {user.email}
//                                                 </p>
//                                             )}
//                                         </div>

//                                         <Link
//                                             href="/profile"
//                                             onClick={() => setMenuOpen(false)}
//                                             className="block px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-50"
//                                         >
//                                             Thông tin cá nhân
//                                         </Link>
//                                         <Link
//                                             href="/orders"
//                                             onClick={() => setMenuOpen(false)}
//                                             className="block px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-50"
//                                         >
//                                             Đơn hàng của tôi
//                                         </Link>
//                                         <Link
//                                             href="/cart"
//                                             onClick={() => setMenuOpen(false)}
//                                             className="block px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-50"
//                                         >
//                                             Giỏ hàng
//                                         </Link>

//                                         <div className="my-1 border-t border-neutral-100" />

//                                         <button
//                                             type="button"
//                                             onClick={handleLogout}
//                                             className="w-full text-left px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 cursor-pointer"
//                                         >
//                                             Đăng xuất
//                                         </button>
//                                     </div>
//                                 )}
//                             </div>
//                         ) : (
//                             <>
//                                 <Link
//                                     href="/login"
//                                     className="text-sm font-medium text-neutral-700 hover:text-neutral-900 px-3 py-2 rounded-xl hover:bg-neutral-100 transition"
//                                 >
//                                     Đăng nhập
//                                 </Link>
//                                 <Link
//                                     href="/register"
//                                     className="text-sm font-semibold text-white bg-neutral-900 hover:bg-neutral-800 px-4 py-2 rounded-xl transition"
//                                 >
//                                     Đăng ký
//                                 </Link>
//                             </>
//                         )}
//                     </nav>
//                 </div>
//             </header>
//         </div>
//     );
// }