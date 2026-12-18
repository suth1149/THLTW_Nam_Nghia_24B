import "./globals.css";

export const metadata = {
  title: "Store App",
  description: "Frontend Next.js kết nối API Laravel",
};

export default function RootLayout({ children }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}