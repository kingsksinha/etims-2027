import Loading from '../common/Loading';
import { warmLink } from '../../routeLoaders';
import { Suspense, useState, useEffect } from 'react';
import '../../styles/site.css';
import { Link, Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { ArrowUp, Megaphone } from 'lucide-react';
import Navbar from './Navbar';
import Footer from './Footer';
import { useSiteConfig } from '../../context/SiteConfigContext';

function PageContent() {
  const { pathname, search, hash, key } = useLocation();
  const navigation = useNavigationType();
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const target = hash && document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'instant' });
        target.focus({ preventScroll: true });
      } else if (navigation !== 'POP') {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [key, hash, navigation]);
  return (
    <Outlet
      key={
        pathname === '/verify'
          ? search
          : pathname === '/submission' || pathname === '/tracks'
            ? pathname + search
            : pathname
      }
    />
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  const [showTopBtn, setShowTopBtn] = useState(false);
  const { registrationStatus, submissionStatus, announcementEnabled, announcementText } = useSiteConfig();

  useEffect(() => {
    const onScroll = () => {
      setShowTopBtn(window.scrollY > 360);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div
      onPointerOver={(e) => warmLink(e.target)}
      onFocus={(e) => warmLink(e.target)}
      onPointerDown={(e) => warmLink(e.target)}
      className="flex min-h-screen flex-col overflow-x-clip bg-background text-text-dark"
    >
      {announcementEnabled && announcementText && (
        <div className="bg-[#5C1324] text-[#F3D993] border-b border-[#BF982E]/40 px-4 py-2 text-center text-xs font-medium">
          <span className="inline-flex items-center justify-center gap-2">
            <Megaphone className="h-3.5 w-3.5 shrink-0 text-[#F3D993]" />
            <span>{announcementText}</span>
          </span>
        </div>
      )}
      <a href="#content" className="site-skip">
        Skip to content
      </a>
      <Navbar />
      <main id="content" tabIndex={-1} className="flex-1 overflow-x-clip">
        <Suspense key={pathname} fallback={<Loading message="Opening page…" className="min-h-[60vh]" />}>
          <PageContent />
        </Suspense>
      </main>
      <Footer />
      {showTopBtn && ['/', '/about', '/tracks', '/venue', '/committees', '/dates'].includes(pathname) && (
        <nav aria-label="Quick participation" className="visit-actions">
          <Link to="/registration">{registrationStatus.isOpen ? 'Register' : 'Fees'}</Link>
          <Link to="/submission">{submissionStatus.isOpen ? 'Submit paper' : 'Papers'}</Link>
          <Link to="/dashboard">My ETIMS</Link>
          <button
            type="button"
            aria-label="Back to top"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <ArrowUp size={17} />
          </button>
        </nav>
      )}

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
