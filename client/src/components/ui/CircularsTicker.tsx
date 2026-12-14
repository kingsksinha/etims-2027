import { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  Megaphone,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  X,
  FileText,
  Calendar,
  ExternalLink,
} from 'lucide-react';
import Container from '../common/Container';
import { useSiteConfig } from '../../context/SiteConfigContext';

interface ConferenceCircular {
  id: string;
  tag: string;
  date: string;
  title: string;
  summary: string;
  to: string;
  ctaLabel: string;
  isExternalPdf?: boolean;
}

const OFFICIAL_CIRCULARS: ConferenceCircular[] = [
  {
    id: 'CIRC-2027-01',
    tag: 'CALL FOR PAPERS',
    date: 'Jan 2027',
    title: 'Call for Papers Open Across 8 Multidisciplinary Tracks (T1–T8)',
    summary:
      'Original, unpublished research manuscripts are invited across CS & AI, Civil, Electrical, Mechanical, ECE, Applied Science, Management, and Humanities.',
    to: '/tracks',
    ctaLabel: 'Explore 8 Tracks',
  },
  {
    id: 'CIRC-2027-02',
    tag: 'SUBMISSION DEADLINE',
    date: '30 Mar 2027',
    title: 'Full Paper Submission Deadline: 30 March 2027 (<15% Similarity)',
    summary:
      'Authors must submit anonymized manuscripts (6–8 pages, IEEE/Springer two-column format) for double-blind Technical Program Committee review.',
    to: '/submission',
    ctaLabel: 'Submit Manuscript',
  },
  {
    id: 'CIRC-2027-03',
    tag: 'REGISTRATION',
    date: '20 Jun 2027',
    title: 'Early-Bird Delegate Registration Open Until 20 June 2027 (₹800 – ₹3,500)',
    summary:
      'Discounted early-bird tariffs are active for UG Students, Research Scholars, Faculty, Industry Delegates, and Non-Presenting Attendees.',
    to: '/registration',
    ctaLabel: 'View Fee Tiers',
  },
  {
    id: 'CIRC-2027-04',
    tag: 'PHYSICAL SUMMIT',
    date: '23–24 Jul 2027',
    title: 'In-Person Convention at NSIT Bihta Campus (Adjacent to IIT Patna)',
    summary:
      'All keynote addresses, parallel oral/poster sessions, and workshops will be conducted in physical mode at NSIT Amhara, Bihta, Patna.',
    to: '/venue',
    ctaLabel: 'Campus & Transit',
  },
  {
    id: 'CIRC-2027-05',
    tag: 'BROCHURE & DATES',
    date: 'Official PDF',
    title: 'Download Official ETIMS 2027 Conference Brochure & Milestone Calendar',
    summary:
      'Access the complete official brochure PDF, committee directory, and one-click .ics calendar reminders for every submission milestone.',
    to: '/NSIT_Conference_Brochure_Final.pdf',
    ctaLabel: 'Open Brochure PDF',
    isExternalPdf: true,
  },
];

export default function CircularsTicker() {
  const { isEarlyFeeActive, terms } = useSiteConfig();
  const sectionRef = useRef<HTMLElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const circulars = useMemo(
    () =>
      OFFICIAL_CIRCULARS.map((item) => {
        if (item.id !== 'CIRC-2027-03') return item;
        return isEarlyFeeActive
          ? {
              ...item,
              date: terms.earlyDeadline,
              title: `Early-Bird Delegate Registration Open Until ${terms.earlyDeadline} (₹500 – ₹3,500)`,
              summary:
                'Discounted early-bird tariffs are active for UG Students, Research Scholars, Faculty, Industry Delegates, and Non-Presenting Attendees.',
            }
          : {
              ...item,
              date: terms.finalDeadline,
              title: `Regular Delegate Registration Open Until ${terms.finalDeadline}`,
              summary: `Regular registration tariffs are currently active for all delegate categories until ${terms.finalDeadline}.`,
            };
      }),
    [isEarlyFeeActive, terms.earlyDeadline, terms.finalDeadline]
  );

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.1 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible || paused || modalOpen) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % circulars.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isVisible, paused, modalOpen, circulars.length]);

  useEffect(() => {
    if (!modalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [modalOpen]);

  const current = circulars[activeIndex];

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + circulars.length) % circulars.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % circulars.length);
  };

  return (
    <>
      <section
        ref={sectionRef}
        aria-label="Official Conference Circulars"
        className="relative border-b border-[#E7E0D6] bg-white py-3"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <Container>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            {/* Left Pill + Active Circular Headline */}
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7B1123] px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-white shrink-0">
                <Megaphone className="h-3 w-3 text-[#F3D993]" />
                <span>Circulars</span>
              </span>

              <span className="hidden sm:inline-block rounded-md bg-[#FAF8F5] border border-[#BF982E]/40 px-2 py-0.5 text-[10px] font-mono font-bold text-[#7B1123] shrink-0">
                {current.date}
              </span>

              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="text-left text-xs sm:text-sm font-semibold text-[#1C1917] hover:text-[#7B1123] transition-colors min-h-12 line-clamp-3 sm:min-h-0 sm:line-clamp-none sm:truncate cursor-pointer min-w-0 flex-1"
                title={current.title}
              >
                {current.title}
              </button>
            </div>

            {/* Right Controls */}
            <div className="flex items-center justify-between md:justify-end gap-2 shrink-0">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handlePrev}
                  className="rounded-lg border border-[#E7E0D6] bg-[#FAF8F5] p-1 text-[#57534E] hover:text-[#7B1123] hover:border-[#7B1123]/40 transition-colors cursor-pointer"
                  aria-label="Previous Circular"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="text-[10px] font-mono text-[#78716C] px-1">
                  {activeIndex + 1}/{circulars.length}
                </span>
                <button
                  type="button"
                  onClick={handleNext}
                  className="rounded-lg border border-[#E7E0D6] bg-[#FAF8F5] p-1 text-[#57534E] hover:text-[#7B1123] hover:border-[#7B1123]/40 transition-colors cursor-pointer"
                  aria-label="Next Circular"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#BF982E]/50 bg-[#FAF8F5] hover:bg-[#7B1123] hover:text-white hover:border-[#7B1123] px-2.5 py-1 text-[11px] font-bold text-[#7B1123] transition-colors cursor-pointer"
              >
                <span>All Circulars</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        </Container>
      </section>

      {/* Portal-Mounted Official Circulars Modal */}
      {modalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 overflow-y-auto overscroll-contain"
            role="dialog"
            aria-modal="true"
            aria-labelledby="circulars-modal-title"
          >
            <div
              onClick={() => setModalOpen(false)}
              className="fixed inset-0 bg-black/80 backdrop-blur-md cursor-pointer"
              aria-hidden="true"
            />

            <div className="relative z-10 w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl sm:rounded-3xl border border-[#BF982E]/40 bg-white shadow-2xl overflow-hidden text-[#1C1917]">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[#E7E0D6] bg-[#5C1324] px-5 py-4 text-white">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 border border-[#BF982E]/40 text-[#F3D993]">
                    <Megaphone className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#F3D993] block">
                      ETIMS 2027 &bull; NSIT Bihta Secretariat
                    </span>
                    <h3 id="circulars-modal-title" className="font-heading text-base sm:text-lg font-bold">
                      Official Circulars &amp; Announcements
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg p-1.5 text-white/80 hover:text-white hover:bg-white/10 border border-[#BF982E]/30 transition-colors cursor-pointer"
                  aria-label="Close Circulars Modal"
                >
                  <X className="h-4 w-4 text-[#F3D993]" />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3.5 bg-[#FAF8F5]">
                {circulars.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-[#E7E0D6] bg-white p-4 shadow-2xs space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-bold text-[#7B1123] bg-[#7B1123]/10 border border-[#7B1123]/20 rounded-full px-2.5 py-0.5">
                          {item.tag}
                        </span>
                        <span className="font-mono text-[10px] text-[#78716C]">{item.id}</span>
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#8C6D1F]">
                        <Calendar className="h-3 w-3 text-[#BF982E]" />
                        {item.date}
                      </span>
                    </div>

                    <h4 className="font-heading text-sm sm:text-base font-bold text-[#1C1917]">
                      {item.title}
                    </h4>

                    <p className="text-xs text-[#57534E] leading-relaxed">{item.summary}</p>

                    <div className="pt-1">
                      {item.isExternalPdf ? (
                        <a
                          href={item.to}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setModalOpen(false)}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7B1123] hover:underline"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>{item.ctaLabel}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <Link
                          to={item.to}
                          onClick={() => setModalOpen(false)}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7B1123] hover:underline"
                        >
                          <span>{item.ctaLabel}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
