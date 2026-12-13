import { useState, useCallback, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useScroll, useSpring, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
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
import { CONVENOR, HOST_INSTITUTION, TAB_NAV_ITEMS, FACULTY_TASK_TEAMS } from '../utils/constants';

export default function HomePage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<string>('about');
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });
  const {
    conference: CONFERENCE,
    tracks: PROVISIONAL_TRACKS,
    convenor: LIVE_CONVENOR,
    hostInstitution: LIVE_HOST,
  } = useSiteConfig();

  const goToTab = useCallback(
    (tabIdOrPath: string) => {
      const matched = TAB_NAV_ITEMS.find((t) => t.id === tabIdOrPath || t.path === tabIdOrPath);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      navigate(matched?.path ?? '/');
    },
    [navigate],
  );

  const mergedConvenor = { ...CONVENOR, ...LIVE_CONVENOR };

  const tabContent: Record<string, ReactNode> = {
    about: (
      <AboutTab
        institutionName={LIVE_HOST.name || HOST_INSTITUTION.name}
        onExplore={() => goToTab('about')}
      />
    ),
    committees: (
      <CommitteesTab
        memberCount={FACULTY_TASK_TEAMS.length}
        convenor={mergedConvenor}
        onExplore={() => goToTab('committees')}
      />
    ),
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

      <HeroSection />
      <SocialProofBar />
      <CircularsTicker />
      <TrackShowcase />

      <section className="relative py-12 lg:py-20 bg-[#F3EDE6] border-b border-[#E7E0D6] overflow-hidden">
        <div className="pointer-events-none absolute top-16 -right-36 h-96 w-96 rounded-full bg-[#BF982E]/10 blur-[140px]" />
        <div className="pointer-events-none absolute bottom-16 -left-36 h-96 w-96 rounded-full bg-[#7B1123]/8 blur-[140px]" />
        <Container className="relative z-10">
          <div className="flex flex-col items-center text-center max-w-3xl mx-auto mb-10 sm:mb-12">
            <h2 className="font-heading text-3xl font-bold tracking-tight text-[#411021] sm:text-5xl">
              Conference guide
            </h2>
            <div className="mt-6 sm:mt-8 grid grid-cols-2 sm:inline-flex sm:flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[#E7E0D6] bg-white p-1.5 shadow-xs w-full sm:w-auto max-w-4xl">
              {TAB_NAV_ITEMS.filter((t) => t.id !== 'home').map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={activeTab === tab.id}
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
            initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-[#E7E0D6] bg-white p-5 sm:p-8 md:p-10 shadow-lg max-w-5xl mx-auto"
          >
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#7B1123] via-[#BF982E] to-[#7B1123]" />
            <AnimatePresence mode="wait">{tabContent[activeTab]}</AnimatePresence>
          </motion.div>

          <div className="mt-6 flex justify-center">
            <button
              type="button"
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold text-[#7B1123] hover:underline"
              onClick={() => goToTab(activeTab)}
            >
              Open {TAB_NAV_ITEMS.find((item) => item.id === activeTab)?.label} <ArrowRight size={16} />
            </button>
          </div>
        </Container>
      </section>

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
