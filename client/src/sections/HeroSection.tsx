import { useEffect, useRef, useState, type RefObject } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useScroll, useTransform, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Calendar,
  MapPin,
  FileText,
  Sparkles,
  Download,
  Award,
  BookOpen,
  Layers,
  IndianRupee,
} from 'lucide-react';
import Container from '../components/common/Container';
import CountdownTimer from '../components/ui/CountdownTimer';
import { CONFERENCE, HOST_INSTITUTION } from '../utils/constants';
import { useSiteConfig } from '../context/SiteConfigContext';

function DesktopParallaxHeroImage({ heroRef }: { heroRef: RefObject<HTMLElement | null> }) {
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const parallaxY = useTransform(scrollYProgress, [0, 1], [0, -70]);

  return (
    <motion.img
      src="/assets/nsit-building-real.jpg"
      alt="Netaji Subhas Institute of Technology Academic Building, Bihta, Patna"
      width={1200}
      height={800}
      decoding="async"
      fetchPriority="high"
      style={{ y: parallaxY }}
      className="h-[115%] w-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
    />
  );
}

const HIGHLIGHTS = [
  { icon: Layers, label: '08 Multidisciplinary Tracks', sub: 'AI, IoT, Clean Energy & Mgmt', to: '/tracks' },
  { icon: BookOpen, label: 'Double-Blind Peer Review', sub: 'Strict <15% plagiarism screening', to: '/submission' },
  { icon: Award, label: 'Proceedings & E-Certificates', sub: 'Official ISBN conference volume', to: '/about' },
  { icon: IndianRupee, label: 'Early-Bird From ₹500', sub: 'Student, Scholar & Faculty tiers', to: '/registration' },
];

export default function HeroSection() {
  const navigate = useNavigate();
  const { isEarlyFeeActive } = useSiteConfig();
  const heroRef = useRef<HTMLElement | null>(null);
  const shouldReduceMotion = useReducedMotion();
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(min-width: 768px)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const enableParallax = isDesktop && !shouldReduceMotion;

  return (
    <section
      ref={heroRef}
      className="relative overflow-hidden bg-[#FAF8F5] pt-5 pb-8 sm:pt-7 sm:pb-10 lg:pt-8 lg:pb-10 border-b border-[#E7E0D6]"
    >
      {/* Subtle Architectural Maroon Accent Band behind Right Showcase on Desktop */}
      <div
        className="pointer-events-none hidden lg:block absolute top-0 right-0 bottom-0 w-[34%] bg-gradient-to-b from-[#5C1324]/[0.06] via-[#BF982E]/[0.05] to-transparent border-l border-[#BF982E]/20"
        aria-hidden="true"
      />

      {/* Ambient Glows */}
      <div
        className="pointer-events-none absolute -top-28 right-12 h-[28rem] w-[28rem] rounded-full bg-[#BF982E]/10 blur-[110px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-0 -left-28 h-[24rem] w-[24rem] rounded-full bg-[#7B1123]/8 blur-[110px]"
        aria-hidden="true"
      />

      <Container className="relative z-10 w-full min-w-0">
        <div className="grid gap-10 lg:gap-12 lg:grid-cols-12 lg:items-center w-full min-w-0">
          {/* Left Column: Editorial Conference Identity (7 cols) */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            className="flex w-full min-w-0 flex-col items-start lg:col-span-7"
          >
            {/* Single Institutional Eyebrow */}
            <div className="mb-3 inline-flex items-center gap-2.5 rounded-full border border-[#7B1123]/25 bg-white px-3.5 py-1 shadow-xs">
              <span className="h-2 w-2 rounded-full bg-[#7B1123] shrink-0" />
              <span className="font-mono text-[11px] font-bold tracking-wider text-[#7B1123] uppercase">
                1st National Conference &bull; ETIMS 2027
              </span>
            </div>

            {/* Monumental Headline with Crisp Editorial Left Rule */}
            <div className="w-full min-w-0 border-l-4 border-[#7B1123] pl-4 sm:pl-5">
              <h1
                className="font-heading font-black leading-[1.06] tracking-tight text-[#1C1917] break-words"
                style={{ fontSize: 'clamp(2rem, 4.2vw, 3.35rem)' }}
              >
                Emerging Technologies,{' '}
                <span className="text-[#7B1123]">Innovation</span> and Multidisciplinary Studies
              </h1>
              <p className="mt-2 text-xs sm:text-sm font-mono font-bold uppercase tracking-widest text-[#8C6D1F]">
                Engineering &bull; Applied Sciences &bull; Management &bull; Humanities
              </p>
            </div>

            {/* Lead Copy */}
            <p className="mt-3.5 max-w-xl text-sm sm:text-[15px] leading-relaxed text-[#57534E]">
              Hosted at <strong className="text-[#1C1917] font-semibold">{HOST_INSTITUTION.name}</strong>, Amhara, Bihta, Patna — bringing together researchers, faculty, industry practitioners, and scholars for two days of peer-reviewed paper presentations and keynotes.
            </p>

            {/* High-Contrast Maroon & Gold Key-Facts Ribbon */}
            <div className="mt-4 w-full max-w-xl rounded-2xl bg-gradient-to-r from-[#5C1324] via-[#6D1023] to-[#7B1123] p-3.5 sm:px-5 sm:py-3.5 text-white border border-[#BF982E]/50 shadow-[0_14px_30px_-10px_rgba(92,19,36,0.45)]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/12 border border-[#F3D993]/35 text-[#F3D993]">
                    <Calendar className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-[#F3D993]">
                      Conference Dates
                    </span>
                    <span className="block font-heading text-base font-bold text-white leading-tight">
                      23–24 July 2027
                    </span>
                    <span className="block text-[11px] text-white/75">
                      ({CONFERENCE.datesTentativeLabel} &bull; Physical)
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 sm:border-l sm:border-white/15 sm:pl-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/12 border border-[#F3D993]/35 text-[#F3D993]">
                    <MapPin className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-[#F3D993]">
                      Host Venue
                    </span>
                    <span className="block font-heading text-base font-bold text-white truncate leading-tight">
                      NSIT Campus, Bihta
                    </span>
                    <span className="block text-[11px] text-white/75 truncate">
                      Patna, Bihar (~30 km from Patna)
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Action CTAs */}
            <div className="mt-4 sm:mt-5 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  navigate('/submission');
                }}
                className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#7B1123] hover:bg-[#5C1324] px-6 py-3 text-sm font-bold text-white shadow-[0_8px_20px_rgba(123,17,35,0.28)] hover:-translate-y-0.5 transition-all cursor-pointer"
              >
                <FileText className="h-4 w-4 text-[#F3D993]" />
                <span>Submit Paper</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  navigate('/tracks');
                }}
                className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#BF982E] bg-white hover:bg-[#FAF8F5] px-5 py-3 text-sm font-bold text-[#7B1123] shadow-xs hover:-translate-y-0.5 transition-all cursor-pointer"
              >
                <Sparkles className="h-4 w-4 text-[#BF982E]" />
                <span>Explore 08 Tracks</span>
              </button>

              <a
                href="/NSIT_Conference_Brochure_Final.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#E7E0D6] bg-white hover:border-[#7B1123]/40 px-4 py-3 text-sm font-bold text-[#57534E] hover:text-[#7B1123] shadow-xs hover:-translate-y-0.5 transition-all cursor-pointer"
                title="Download Official ETIMS 2027 Brochure PDF"
              >
                <Download className="h-4 w-4 text-[#BF982E]" />
                <span>Brochure (PDF)</span>
              </a>
            </div>
          </motion.div>

          {/* Right Column: Clean Campus Showcase + Blush Brochure Dock (5 cols) */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="flex w-full min-w-0 flex-col items-center justify-center lg:col-span-5"
          >
            <div className="w-full overflow-hidden rounded-3xl border-2 border-[#BF982E]/55 bg-[#FDF6F6] shadow-[0_24px_60px_-14px_rgba(92,19,36,0.28)] group">
              {/* Unobstructed Campus Photograph */}
              <div className="relative h-52 sm:h-60 lg:h-[235px] w-full overflow-hidden bg-[#2A0710]">
                {enableParallax ? (
                  <DesktopParallaxHeroImage heroRef={heroRef} />
                ) : (
                  <img
                    src="/assets/nsit-building-real.jpg"
                    alt="Netaji Subhas Institute of Technology Academic Building, Bihta, Patna"
                    width={1200}
                    height={800}
                    decoding="async"
                    fetchPriority="high"
                    className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                  />
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-[#4A0D1C]/45 via-transparent to-black/25 pointer-events-none" />

                {/* Top Status Pills */}
                <div className="absolute top-3.5 left-3.5 right-3.5 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
                  <span className="inline-flex items-center gap-1.5 bg-black/55 backdrop-blur-md text-white border border-white/15 px-3 py-1 rounded-full text-[10px] font-mono font-bold tracking-wider">
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                    <span>NSIT CAMPUS &bull; BIHTA</span>
                  </span>
                  <span className="bg-[#5C1324]/90 backdrop-blur-md text-[#F3D993] border border-[#BF982E]/45 px-3 py-1 rounded-full text-[10px] font-mono font-bold tracking-wider">
                    NH-922 &bull; 9.2 ACRES
                  </span>
                </div>
              </div>

              {/* Crisp Blush-Rose Institutional Dock (High-Contrast Dark Ink on Blush) */}
              <div className="bg-gradient-to-b from-[#FDF5F5] to-[#FAF0F1] border-t border-[#BF982E]/45 px-4 py-3.5 sm:px-5 sm:py-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-heading text-base sm:text-lg font-extrabold text-[#1C1917] leading-snug">
                      Netaji Subhas Institute of Technology
                    </h3>
                    <p className="text-xs text-[#57534E] mt-0.5">
                      Official Host Institution &bull; Amhara, Bihta, Patna
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#7B1123]/10 border border-[#7B1123]/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#7B1123]">
                    PHYSICAL
                  </span>
                </div>

                <div className="rounded-2xl bg-white/85 border border-[#E7D8DA] px-3 py-2.5 shadow-xs">
                  <div className="flex items-center justify-between gap-2 mb-2 border-b border-[#7B1123]/10 pb-1.5">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#7B1123] font-bold">
                      Inauguration Countdown
                    </span>
                    <span className="font-mono text-[10px] text-[#8C6D1F] font-bold">
                      23 July 2027
                    </span>
                  </div>
                  <CountdownTimer targetDate={CONFERENCE.countdownTarget} variant="light" />
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Bottom Institutional Highlights Bar */}
        <div className="mt-6 sm:mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-5 border-t border-[#E7E0D6]">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  navigate(item.to);
                }}
                className="flex items-center gap-3 rounded-2xl border border-[#E7E0D6] bg-white/90 hover:border-[#BF982E]/70 hover:-translate-y-0.5 hover:shadow-md px-3.5 py-2.5 shadow-xs transition-all text-left cursor-pointer group"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7B1123]/8 border border-[#7B1123]/15 text-[#7B1123] group-hover:bg-[#7B1123] group-hover:text-white transition-colors">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#1C1917] group-hover:text-[#7B1123] truncate transition-colors">
                    {item.to === '/registration' && !isEarlyFeeActive ? 'Regular Fee From ₹500' : item.label}
                  </div>
                  <div className="text-[11px] text-[#57534E] truncate">{item.sub}</div>
                </div>
              </button>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
