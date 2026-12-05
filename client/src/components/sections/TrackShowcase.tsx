import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';
import Container from '../common/Container';
import { useSiteConfig } from '../../context/SiteConfigContext';

const TRACK_BADGES: Record<string, { label: string; tone: string }> = {
  T1: { label: 'Popular', tone: 'bg-[#7B1123] text-white' },
  T3: { label: 'Popular', tone: 'bg-[#7B1123] text-white' },
  T6: { label: 'Limited Seats', tone: 'bg-amber-600 text-white' },
  T8: { label: 'New', tone: 'bg-emerald-700 text-white' },
};

function TrackIllustration({ code, color }: { code: string; color: string }) {
  switch (code) {
    case 'T1': // AI Neural Network
      return (
        <svg viewBox="0 0 36 36" className="h-8 w-8" fill="none" aria-hidden="true">
          <circle cx="8" cy="10" r="2.5" stroke={color} strokeWidth="2" />
          <circle cx="8" cy="26" r="2.5" stroke={color} strokeWidth="2" />
          <circle cx="18" cy="18" r="3" fill={color} fillOpacity="0.2" stroke={color} strokeWidth="2" />
          <circle cx="28" cy="10" r="2.5" stroke={color} strokeWidth="2" />
          <circle cx="28" cy="26" r="2.5" stroke={color} strokeWidth="2" />
          <path d="M10.5 11.5L15.5 16M10.5 24.5L15.5 20M20.5 16L25.5 11.5M20.5 20L25.5 24.5" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'T2': // Civil Bridge Structure
      return (
        <svg viewBox="0 0 36 36" className="h-8 w-8" fill="none" aria-hidden="true">
          <path d="M4 25H32" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M10 25V10M26 25V10" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <path d="M10 12C14 18 22 18 26 12" stroke={color} strokeWidth="1.8" />
          <path d="M10 14L6 25M26 14L30 25M18 16.5V25" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'T3': // Microchip / VLSI
      return (
        <svg viewBox="0 0 36 36" className="h-8 w-8" fill="none" aria-hidden="true">
          <rect x="10" y="10" width="16" height="16" rx="3" stroke={color} strokeWidth="2" />
          <rect x="14.5" y="14.5" width="7" height="7" rx="1" fill={color} fillOpacity="0.25" stroke={color} strokeWidth="1.6" />
          <path d="M14 6V10M22 6V10M14 26V30M22 26V30M6 14H10M6 22H10M26 14H30M26 22H30" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'T4': // Mechanical Gear / Turbine
      return (
        <svg viewBox="0 0 36 36" className="h-8 w-8" fill="none" aria-hidden="true">
          <circle cx="18" cy="18" r="5" stroke={color} strokeWidth="2" />
          <circle cx="18" cy="18" r="10" stroke={color} strokeWidth="1.8" strokeDasharray="3 3" />
          <path d="M18 5V9M18 27V31M5 18H9M27 18H31" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'T5': // Applied Sciences Atom
      return (
        <svg viewBox="0 0 36 36" className="h-8 w-8" fill="none" aria-hidden="true">
          <circle cx="18" cy="18" r="2.5" fill={color} />
          <ellipse cx="18" cy="18" rx="12" ry="5" transform="rotate(35 18 18)" stroke={color} strokeWidth="1.7" />
          <ellipse cx="18" cy="18" rx="12" ry="5" transform="rotate(-35 18 18)" stroke={color} strokeWidth="1.7" />
        </svg>
      );
    case 'T6': // Management Growth Chart
      return (
        <svg viewBox="0 0 36 36" className="h-8 w-8" fill="none" aria-hidden="true">
          <path d="M6 28H30" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <rect x="8" y="19" width="4.5" height="9" rx="1" fill={color} fillOpacity="0.25" stroke={color} strokeWidth="1.6" />
          <rect x="15.5" y="14" width="4.5" height="14" rx="1" fill={color} fillOpacity="0.25" stroke={color} strokeWidth="1.6" />
          <rect x="23" y="9" width="4.5" height="19" rx="1" fill={color} fillOpacity="0.25" stroke={color} strokeWidth="1.6" />
        </svg>
      );
    case 'T7': // Humanities Open Book
      return (
        <svg viewBox="0 0 36 36" className="h-8 w-8" fill="none" aria-hidden="true">
          <path d="M18 11C14.5 9 9 9 6 10.5V26.5C9 25 14.5 25 18 27C21.5 25 27 25 30 26.5V10.5C27 9 21.5 9 18 11Z" stroke={color} strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M18 11V27" stroke={color} strokeWidth="1.8" />
        </svg>
      );
    default: // T8 Clean Energy / Solar Leaf
      return (
        <svg viewBox="0 0 36 36" className="h-8 w-8" fill="none" aria-hidden="true">
          <path d="M27 9C17 9 10 15 10 25C20 25 27 19 27 9Z" fill={color} fillOpacity="0.2" stroke={color} strokeWidth="2" strokeLinejoin="round" />
          <path d="M9 27L21 15" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
  }
}

export default function TrackShowcase() {
  const navigate = useNavigate();
  const { tracks } = useSiteConfig();
  const reduced = useReducedMotion();
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  return (
    <section aria-label="Research Tracks Showcase" className="relative py-16 sm:py-22 bg-[#FAF8F5]">
      <Container>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BF982E]/50 bg-white px-3.5 py-1 text-[11px] font-mono font-bold text-[#7B1123] shadow-xs mb-3">
              <Sparkles className="h-3.5 w-3.5 text-[#BF982E]" />
              <span>08 MULTIDISCIPLINARY TRACKS</span>
            </span>
            <h2 className="font-heading text-2xl sm:text-4xl font-black text-[#1C1917] tracking-tight">
              Research Tracks &amp; <span className="text-[#7B1123]">Call for Papers</span>
            </h2>
          </div>

          <button
            type="button"
            onClick={() => navigate('/tracks')}
            className="min-h-[44px] self-start sm:self-auto inline-flex items-center gap-2 rounded-xl border border-[#7B1123]/30 bg-white hover:bg-[#7B1123] hover:text-white px-4 py-2.5 text-xs font-bold text-[#7B1123] transition-colors cursor-pointer"
          >
            <span>Compare All Tracks</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Mobile horizontal scroll-snap; Desktop staggered masonry grid */}
        <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-4 overflow-x-auto sm:overflow-visible snap-x snap-mandatory pb-4 sm:pb-0 -mx-4 px-4 sm:mx-0 sm:px-0">
          {tracks.map((track, idx) => {
            const isHovered = hoveredId === track.id;
            const badge = TRACK_BADGES[track.code];
            const staggerClass = idx % 2 === 1 ? 'lg:mt-5' : '';

            return (
              <motion.div
                key={track.id}
                onMouseEnter={() => setHoveredId(track.id)}
                onMouseLeave={() => setHoveredId(null)}
                initial={reduced ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: reduced ? 0 : 0.4, delay: reduced ? 0 : idx * 0.04 }}
                onClick={() => navigate(`/submission?track=${encodeURIComponent(track.id)}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/submission?track=${encodeURIComponent(track.id)}`);
                  }
                }}
                aria-label={`${track.code}: ${track.title}. Click to submit paper.`}
                style={{
                  backgroundColor: isHovered ? `${track.color}14` : '#FFFFFF',
                }}
                className={`snap-start shrink-0 w-[82vw] sm:w-auto group relative flex flex-col justify-between rounded-3xl border border-[#E7E0D6] hover:border-[#7B1123]/40 p-5 shadow-xs hover:shadow-lg transition-all duration-300 cursor-pointer ${staggerClass}`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E7E0D6] bg-[#FAF8F5] transition-transform duration-300 ${
                        !reduced ? 'group-hover:scale-110 group-hover:rotate-3' : ''
                      }`}
                    >
                      <TrackIllustration code={track.code} color={track.color} />
                    </div>

                    <div className="flex items-center gap-1.5">
                      {badge && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-mono font-bold ${badge.tone} ${
                            !reduced ? 'animate-pulse' : ''
                          }`}
                        >
                          {badge.label}
                        </span>
                      )}
                      <span className="rounded-lg bg-[#FAF8F5] border border-[#E7E0D6] px-2 py-0.5 font-mono text-[10px] font-bold text-[#7B1123]">
                        {track.code}
                      </span>
                    </div>
                  </div>

                  <h3 className="font-heading text-base font-extrabold text-[#1C1917] group-hover:text-[#7B1123] transition-colors leading-snug">
                    {track.title}
                  </h3>

                  <p className="text-xs text-[#57534E] leading-relaxed">{track.tagline}</p>

                  {/* Expanded topics on hover / focus (always accessible) */}
                  <div
                    className={`overflow-hidden transition-all duration-300 ${
                      isHovered ? 'max-h-40 opacity-100 pt-1' : 'max-h-0 sm:max-h-0 opacity-0'
                    }`}
                  >
                    <div className="flex flex-wrap gap-1 pt-2 border-t border-[#E7E0D6]">
                      {track.illustrativeTopics.slice(0, 4).map((topic, tIdx) => (
                        <span
                          key={tIdx}
                          className="rounded-md bg-white/90 border border-[#E7E0D6] px-2 py-0.5 text-[10px] font-medium text-[#44403C]"
                        >
                          {topic}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#E7E0D6] flex items-center justify-between text-xs font-bold text-[#7B1123] min-h-[36px]">
                  <span>Submit to {track.code}</span>
                  <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </motion.div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
