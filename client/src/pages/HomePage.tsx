import { useState, useCallback, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Sparkles, ExternalLink } from 'lucide-react';
import Container from '../components/common/Container';
import HeroSection from '../sections/HeroSection';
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
import {
  CONFERENCE, CONVENOR, HOST_INSTITUTION,
  TAB_NAV_ITEMS, PROVISIONAL_TRACKS, FACULTY_TASK_TEAMS,
} from '../utils/constants';

export default function HomePage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<string>('about');

  const goToTab = useCallback((tabIdOrPath: string) => {
    const matched = TAB_NAV_ITEMS.find((t) => t.id === tabIdOrPath || t.path === tabIdOrPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    navigate(matched?.path ?? '/');
  }, [navigate]);

  const tabContent: Record<string, ReactNode> = {
    about: <AboutTab institutionName={HOST_INSTITUTION.name} onExplore={() => goToTab('about')} />,
    committees: <CommitteesTab memberCount={FACULTY_TASK_TEAMS.length} convenor={CONVENOR} onExplore={() => goToTab('committees')} />,
    tracks: <TracksTab tracks={PROVISIONAL_TRACKS} onExplore={() => goToTab('tracks')} />,
    dates: <DatesTab dateDisplay={CONFERENCE.dateDisplay} onExplore={() => goToTab('dates')} />,
    submission: <SubmissionTab onExplore={() => goToTab('submission')} />,
    registration: <RegistrationTab onExplore={() => goToTab('registration')} />,
    venue: <VenueTab onExplore={() => goToTab('venue')} />,
    contact: <ContactTab convenor={CONVENOR} onExplore={() => goToTab('contact')} />,
  };

  return (
    <>
      <HeroSection />
      <CircularsTicker />

      <section className="relative py-16 sm:py-24 bg-gradient-to-b from-midnight via-navy/50 to-midnight border-b border-border-dark overflow-hidden">
        <div className="pointer-events-none absolute top-1/4 -right-40 h-96 w-96 rounded-full bg-cyan/10 blur-[140px]" />
        <div className="pointer-events-none absolute bottom-1/4 -left-40 h-96 w-96 rounded-full bg-primary-teal/10 blur-[140px]" />
        <Container className="relative z-10">
          <div className="flex flex-col items-center text-center max-w-3xl mx-auto mb-10 sm:mb-12">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan/40 bg-navy/80 px-4 py-1.5 text-xs font-mono font-semibold text-cyan mb-4 glow-cyan-sm">
              <Sparkles className="h-3.5 w-3.5" /><span>Instant Tabbed Summit Navigator</span>
            </div>
            <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-light-text">
              Explore ETIMS 2027 by <span className="text-cyan text-glow-cyan">Conference Tabs</span>
            </h2>
            <p className="mt-3 text-sm sm:text-base text-secondary-text">
              Switch between tabs below to preview key information instantly without endless scrolling, or click to open any dedicated section.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-2 max-w-4xl">
              {TAB_NAV_ITEMS.filter((t) => t.id !== 'home').map((tab) => (
                <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                    activeTab === tab.id ? 'bg-gradient-to-r from-primary-teal to-cyan text-midnight shadow-md glow-cyan-sm scale-105' : 'bg-navy/70 border border-border-dark text-secondary-text hover:text-light-text hover:border-cyan/40'
                  }`}>
                  {tab.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-100px' }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="rounded-2xl sm:rounded-3xl border border-[#BF982E]/30 bg-white p-4 sm:p-8 md:p-10 shadow-xl max-w-5xl mx-auto backdrop-blur-md"
          >
            <AnimatePresence mode="wait">{tabContent[activeTab]}</AnimatePresence>
          </motion.div>

          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TAB_NAV_ITEMS.filter((t) => t.id !== 'home').map((item) => (
              <div key={item.id} onClick={() => goToTab(item.id)}
                className="group relative flex flex-col justify-between rounded-3xl border border-border-dark bg-navy/60 p-5 hover:border-cyan/50 hover:bg-navy/80 hover:shadow-xl transition-all cursor-pointer">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono text-cyan uppercase tracking-wider">Conference Tab</span>
                    <ArrowRight className="h-3.5 w-3.5 text-secondary-text group-hover:text-cyan group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h4 className="font-heading text-base font-bold text-light-text group-hover:text-cyan transition-colors">{item.label}</h4>
                  <p className="text-xs text-secondary-text mt-1 leading-snug">{item.description}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-border-dark flex items-center justify-between text-[11px] font-semibold text-cyan">
                  <span>Explore Tab</span><ExternalLink className="h-3 w-3 opacity-60 group-hover:opacity-100" />
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-100px' }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
      >
        <HostConvenorSpotlight onReadProfile={() => goToTab('about')} />
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-100px' }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
      >
        <ConferenceOutcomesStrip />
      </motion.div>
    </>
  );
}
