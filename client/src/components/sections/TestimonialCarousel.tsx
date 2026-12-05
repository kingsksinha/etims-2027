import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Quote, ChevronLeft, ChevronRight } from 'lucide-react';
import Container from '../common/Container';

const TESTIMONIALS = [
  {
    quote:
      'ETIMS 2027 brings together applied engineering, emerging computing, and multidisciplinary research on one collaborative campus platform in Bihar.',
    name: 'Dr. Jyotirmayee Dalei',
    title: 'Director & Co-Patron',
    institution: 'Netaji Subhas Institute of Technology (NSIT), Bihta',
    photo: '/assets/committee/jyotirmayee-dalei.png',
  },
  {
    quote:
      'Our double-blind peer review pipeline and eight thematic tracks are structured to give researchers, PG scholars, and industry practitioners meaningful academic feedback.',
    name: 'Dr. Atif Hussain',
    title: 'Conference Convenor',
    institution: 'Department of Civil Engineering, NSIT Bihta',
    photo: '/assets/committee/atif-hussain.png',
  },
  {
    quote:
      'From smart infrastructure to clean energy and AI, ETIMS 2027 fosters actionable dialogue between academia and regional industry leaders.',
    name: 'Dr. Rajan Kumar',
    title: 'Co-Convenor',
    institution: 'Netaji Subhas Institute of Technology (NSIT), Bihta',
    photo: '/assets/committee/rajan-kumar.png',
  },
];

export default function TestimonialCarousel() {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  useEffect(() => {
    if (paused || reduced) return;
    const t = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % TESTIMONIALS.length);
    }, 6000);
    return () => window.clearInterval(t);
  }, [paused, reduced]);

  const current = TESTIMONIALS[index];

  const handleNext = () => setIndex((prev) => (prev + 1) % TESTIMONIALS.length);
  const handlePrev = () => setIndex((prev) => (prev - 1 + TESTIMONIALS.length) % TESTIMONIALS.length);

  return (
    <section
      aria-label="Organizing Leadership Perspectives"
      className="py-10 sm:py-18 bg-white border-b border-[#E7E0D6]"
    >
      <Container>
        <div
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onTouchStart={(e) => setTouchStartX(e.touches[0]?.clientX ?? null)}
          onTouchEnd={(e) => {
            if (touchStartX === null) return;
            const dx = (e.changedTouches[0]?.clientX ?? touchStartX) - touchStartX;
            if (dx > 40) handlePrev();
            else if (dx < -40) handleNext();
            setTouchStartX(null);
          }}
          className="relative max-w-4xl mx-auto rounded-2xl sm:rounded-3xl border border-[#E7E0D6] bg-[#FAF8F5] p-4 sm:p-10 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 mb-4 sm:mb-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7B1123]/10 border border-[#7B1123]/20 px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-[#7B1123]">
              <Quote className="h-3 w-3" />
              <span>Leadership &amp; Academic Perspectives</span>
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous quote"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[#E7E0D6] bg-white hover:border-[#7B1123] text-[#57534E] hover:text-[#7B1123] cursor-pointer transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next quote"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[#E7E0D6] bg-white hover:border-[#7B1123] text-[#57534E] hover:text-[#7B1123] cursor-pointer transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={current.name}
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: reduced ? 0 : 0.25 }}
              className="space-y-5"
            >
              <blockquote className="font-subheading text-base sm:text-xl font-medium text-[#1C1917] leading-relaxed">
                &ldquo;{current.quote}&rdquo;
              </blockquote>

              <div className="flex items-center gap-3.5 pt-2 border-t border-[#E7E0D6]">
                <img
                  src={current.photo}
                  alt={current.name}
                  className="h-12 w-12 rounded-full object-cover border-2 border-[#BF982E]/50 bg-white shrink-0"
                />
                <div>
                  <div className="font-heading text-sm font-bold text-[#7B1123]">{current.name}</div>
                  <div className="text-xs text-[#57534E]">
                    {current.title} &bull; {current.institution}
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          <div className="mt-5 flex items-center justify-center gap-2">
            {TESTIMONIALS.map((t, i) => (
              <button
                key={t.name}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show quote from ${t.name}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  i === index ? 'w-6 bg-[#7B1123]' : 'w-2 bg-[#D6CEC2]'
                }`}
              />
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
