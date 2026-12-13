import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Quote, Play, Pause, ChevronLeft, ChevronRight } from 'lucide-react';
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
  const [stopped, setStopped] = useState(false);
  const [paused, setPaused] = useState(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  useEffect(() => {
    if (paused || stopped || reduced) return;
    const t = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % TESTIMONIALS.length);
    }, 10000);
    return () => window.clearInterval(t);
  }, [paused, stopped, reduced]);

  const current = TESTIMONIALS[index];

  const handleNext = () => setIndex((prev) => (prev + 1) % TESTIMONIALS.length);
  const handlePrev = () => setIndex((prev) => (prev - 1 + TESTIMONIALS.length) % TESTIMONIALS.length);

  return (
    <section
      aria-label="Organizing leadership perspectives"
      className="voices"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => setTouchStartX(e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        const dx = (e.changedTouches[0]?.clientX ?? 0) - (touchStartX ?? 0);
        if (touchStartX !== null && Math.abs(dx) > 48) (dx > 0 ? handlePrev : handleNext)();
        setTouchStartX(null);
      }}
    >
      <Container className="relative grid items-center gap-7 md:grid-cols-[1fr_2.4fr] md:gap-14">
        <div className="flex items-center gap-5 md:block">
          <img
            src={current.photo}
            loading="lazy"
            alt=""
            className="size-20 shrink-0 rounded-full border-2 border-[#e8ca84] bg-white object-cover object-top md:size-36"
          />
          <div className="md:mt-5">
            <h2 className="font-heading text-xl font-bold text-[#f5d384] sm:text-2xl">{current.name}</h2>
            <p className="mt-2 text-sm font-semibold">{current.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-[#e6d9d7]">{current.institution}</p>
          </div>
        </div>
        <div>
          <Quote size={36} className="mb-5 text-[#e8ca84]" aria-hidden="true" />
          <motion.blockquote
            key={current.name}
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="min-h-[8em] font-heading text-xl leading-snug sm:min-h-[6em] lg:text-[30px]"
          >
            {current.quote}
          </motion.blockquote>
          <div className="flex items-center gap-4">
            <button type="button" onClick={handlePrev} aria-label="Previous quote">
              <ChevronLeft size={19} />
            </button>
            <span className="text-sm tabular-nums">
              {index + 1} / {TESTIMONIALS.length}
            </span>
            <button type="button" onClick={handleNext} aria-label="Next quote">
              <ChevronRight size={19} />
            </button>
            {!reduced && (
              <button
                className="ml-auto"
                aria-label={stopped ? 'Play quotes' : 'Pause quotes'}
                onClick={() => setStopped(!stopped)}
              >
                {stopped ? <Play size={15} /> : <Pause size={15} />}
              </button>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}
