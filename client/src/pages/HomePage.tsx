import { useState, useCallback, useEffect, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useScroll, useSpring, useReducedMotion } from 'framer-motion';
import { ArrowRight, BookOpen } from 'lucide-react';
import Container from '../components/common/Container';
import HeroSection from '../sections/HeroSection';
import SocialProofBar from '../components/sections/SocialProofBar';
import TrackShowcase from '../components/sections/TrackShowcase';
import TestimonialCarousel from '../components/sections/TestimonialCarousel';
import CircularsTicker from '../components/ui/CircularsTicker';
import ConferenceOutcomesStrip from '../components/sections/ConferenceOutcomesStrip';
import HostConvenorSpotlight from '../components/sections/HostConvenorSpotlight';
import AboutTab from '../components/home-tabs/AboutTab';
import CommitteesTab from '../components/home-tabs/CommitteesTab';
import TracksTab from '../components/home-tabs/TracksTab';
import DatesTab from '../components/home-tabs/DatesTab';
import SubmissionTab from '../components/home-tabs/SubmissionTab';
import RegistrationTab from '../components/home-tabs/RegistrationTab';
import VenueTab from '../components/home-tabs/VenueTab';
import ContactTab from '../components/home-tabs/ContactTab';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
  CONVENOR, HOST_INSTITUTION,
  TAB_NAV_ITEMS, FACULTY_TASK_TEAMS,
} from '../utils/constants';

function WaveDivider({ flip = false }: { flip?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`w-full overflow-hidden leading-none bg-[#FAF8F5] ${flip ? 'rotate-180' : ''}`}
    >
      <svg
        viewBox="0 0 1440 36"
        preserveAspectRatio="none"
        className="w-full h-6 sm:h-8 block"
      >
        <defs>
          <linearGradient id="etimsWaveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#7B1123" stopOpacity="0.22" />
            <stop offset="50%" stopColor="#BF982E" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#7B1123" stopOpacity="0.22" />
          </linearGradient>
        </defs>
        <path
          d="M0,18 C360,36 1080,0 1440,18 L1440,36 L0,36 Z"
          fill="#FFFFFF"
        />
        <path
          d="M0,18 C360,36 1080,0 1440,18"
          fill="none"
          stroke="url(#etimsWaveGrad)"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<string>('about');
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const { conference: CONFERENCE, tracks: PROVISIONAL_TRACKS, convenor: LIVE_CONVENOR, hostInstitution: LIVE_HOST } = useSiteConfig();

  useEffect(() => {
    if (shouldReduceMotion || typeof window === 'undefined') return;
    if (!window.matchMedia('(pointer: fine)').matches) return;
    const onMove = (e: MouseEvent) => setCursorPos({ x: e.clientX, y: e.clientY });
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [shouldReduceMotion]);

  const goToTab = useCallback((tabIdOrPath: string) => {
    const matched = TAB_NAV_ITEMS.find((t) => t.id === tabIdOrPath || t.path === tabIdOrPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    navigate(matched?.path ?? '/');
  }, [navigate]);

  const mergedConvenor = { ...CONVENOR, ...LIVE_CONVENOR };

  const tabContent: Record<string, ReactNode> = {
    about: <AboutTab institutionName={LIVE_HOST.name || HOST_INSTITUTION.name} onExplore={() => goToTab('about')} />,
    committees: <CommitteesTab memberCount={FACULTY_TASK_TEAMS.length} convenor={mergedConvenor} onExplore={() => goToTab('committees')} />,
    tracks: <TracksTab tracks={PROVISIONAL_TRACKS} onExplore={() => goToTab('tracks')} />,
    dates: <DatesTab dateDisplay={CONFERENCE.dateDisplay} onExplore={() => goToTab('dates')} />,
    submission: <SubmissionTab onExplore={() => goToTab('submission')} />,
    registration: <RegistrationTab onExplore={() => goToTab('registration')} />,
    venue: <VenueTab onExplore={() => goToTab('venue')} />,
    contact: <ContactTab convenor={mergedConvenor} onExplore={() => goToTab('contact')} />,
  };

  return (
    <div className="relative">
      {/* Scroll Progress Indicator */}
      {!shouldReduceMotion && (
        <motion.div
          aria-hidden="true"
          style={{ scaleX }}
          className="fixed top-0 left-0 right-0 z-50 h-[3px] origin-left bg-gradient-to-r from-[#7B1123] via-[#BF982E] to-[#7B1123] pointer-events-none"
        />
      )}

      {/* Desktop Cursor Spotlight (0.03 opacity) */}
      {cursorPos && !shouldReduceMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 hidden md:block"
          style={{
            background: `radial-gradient(480px circle at ${cursorPos.x}px ${cursorPos.y}px, rgba(123, 17, 35, 0.03), transparent 70%)`,
          }}
        />
      )}

      <HeroSection />
      <SocialProofBar />
      <CircularsTicker />
      <TrackShowcase />
      <WaveDivider />

      <section className="relative py-10 sm:py-24 bg-[#FAF8F5] border-b border-[#E7E0D6] overflow-hidden">
        <div className="pointer-events-none absolute top-16 -right-36 h-96 w-96 rounded-full bg-[#BF982E]/10 blur-[140px]" />
        <div className="pointer-events-none absolute bottom-16 -left-36 h-96 w-96 rounded-full bg-[#7B1123]/8 blur-[140px]" />
        <Container className="relative z-10">
          <div className="flex flex-col items-center text-center max-w-3xl mx-auto mb-10 sm:mb-12">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#BF982E]/50 bg-white px-4 py-1.5 text-xs font-mono font-bold text-[#7B1123] mb-4 shadow-xs">
              <BookOpen className="h-3.5 w-3.5 text-[#BF982E]" />
              <span>SUMMIT OVERVIEW &amp; DIRECTORY</span>
            </div>
            <h2 className="font-heading text-3xl sm:text-4xl font-black text-[#1C1917] tracking-tight">
              Explore <span className="text-[#7B1123]">ETIMS 2027</span> at a Glance
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#57534E] leading-relaxed">
              Preview tracks, deadlines, registration tariffs, and submission guidelines below, or open any dedicated section directly.
            </p>
            <div className="mt-6 sm:mt-8 grid grid-cols-2 sm:inline-flex sm:flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[#E7E0D6] bg-white p-1.5 shadow-xs w-full sm:w-auto max-w-4xl">
              {TAB_NAV_ITEMS.filter((t) => t.id !== 'home').map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-bold transition-all active:scale-[0.98] cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-[#7B1123] text-white shadow-sm'
                      : 'text-[#57534E] hover:bg-[#FAF8F5] hover:text-[#7B1123]'
                  }`}
                >
                  {tab.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-[#E7E0D6] bg-white p-5 sm:p-8 md:p-10 shadow-lg max-w-5xl mx-auto"
          >
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#7B1123] via-[#BF982E] to-[#7B1123]" />
            <AnimatePresence mode="wait">{tabContent[activeTab]}</AnimatePresence>
          </motion.div>

          <div className="mt-8 sm:mt-12 grid gap-3 sm:gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {TAB_NAV_ITEMS.filter((t) => t.id !== 'home').map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => goToTab(item.id)}
                className="group text-left flex flex-col justify-between rounded-2xl border border-[#E7E0D6] bg-white p-5 hover:border-[#7B1123]/50 hover:shadow-md transition-all cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono font-bold text-[#8C6D1F] uppercase tracking-wider">
                      0{idx + 1} &bull; Section
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#A8A29E] group-hover:text-[#7B1123] group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h4 className="font-heading text-base font-bold text-[#1C1917] group-hover:text-[#7B1123] transition-colors">
                    {item.label}
                  </h4>
                  <p className="text-xs text-[#57534E] mt-1 leading-snug">{item.description}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#E7E0D6] flex items-center justify-between text-[11px] font-bold text-[#7B1123]">
                  <span>Open Page</span>
                  <ArrowRight className="h-3 w-3 opacity-60 group-hover:opacity-100" />
                </div>
              </button>
            ))}
          </div>
        </Container>
      </section>

      <WaveDivider />
      <TestimonialCarousel />

      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: shouldReduceMotion ? 0 : 0.5, ease: 'easeOut' }}
      >
        <HostConvenorSpotlight onReadProfile={() => goToTab('about')} />
      </motion.div>
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: shouldReduceMotion ? 0 : 0.5, ease: 'easeOut' }}
      >
        <ConferenceOutcomesStrip />
      </motion.div>
    </div>
  );
}
