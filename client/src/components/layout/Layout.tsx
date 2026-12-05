import { useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { ArrowUp, Megaphone } from 'lucide-react';
import Navbar from './Navbar';
import Footer from './Footer';
import { useSiteConfig } from '../../context/SiteConfigContext';

export default function Layout() {
  const [showTopBtn, setShowTopBtn] = useState(false);
  const { announcementEnabled, announcementText } = useSiteConfig();

  useEffect(() => {
    const onScroll = () => {
      setShowTopBtn(window.scrollY > 360);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-background text-text-dark">
      {announcementEnabled && announcementText && (
        <div className="bg-[#5C1324] text-[#F3D993] border-b border-[#BF982E]/40 px-4 py-2 text-center text-xs font-medium">
          <span className="inline-flex items-center justify-center gap-2">
            <Megaphone className="h-3.5 w-3.5 shrink-0 text-[#F3D993]" />
            <span>{announcementText}</span>
          </span>
        </div>
      )}
      <Navbar />
      <main className="flex-1 overflow-x-hidden">
        <Outlet />
      </main>
      <Footer />

      {/* Floating Back-to-Top Pill */}
      {showTopBtn && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll back to top"
          className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-1.5 rounded-full border border-[#BF982E]/60 bg-[#5C1324]/95 hover:bg-[#7B1123] px-3.5 py-2.5 text-xs font-bold text-[#F3D993] shadow-lg backdrop-blur-md transition-all cursor-pointer active:scale-95"
        >
          <ArrowUp className="h-4 w-4" />
          <span className="hidden sm:inline">Top</span>
        </button>
      )}
    </div>
  );
}
