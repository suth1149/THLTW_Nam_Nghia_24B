import Header from '@/components/shop/Header';
import Footer from '@/components/shop/Footer';

export default function ShopLayout({ children }) {
    return (
        <div className="flex min-h-screen flex-col bg-white">
            <Header />
            <main className="flex-1">{children}</main>
            <Footer />
        </div>
    );
}

