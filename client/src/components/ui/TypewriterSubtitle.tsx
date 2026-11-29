import { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';

const PHRASES = [
  'SCIENCE',
  'ENGINEERING',
  'MANAGEMENT',
  'HUMANITIES',
  'SCIENCE • ENGINEERING • MANAGEMENT • HUMANITIES',
];

export default function TypewriterSubtitle() {
  const shouldReduceMotion = useReducedMotion();
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(min-width: 768px)').matches;
  });
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [phase, setPhase] = useState<'typing' | 'pausing' | 'deleting'>('typing');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const animateEnabled = isDesktop && !shouldReduceMotion;

  useEffect(() => {
    if (!animateEnabled) return;

    const current = PHRASES[phraseIdx];
    let timer: ReturnType<typeof setTimeout>;

    if (phase === 'typing') {
      if (charCount < current.length) {
        timer = setTimeout(() => setCharCount((c) => c + 1), 45);
      } else {
        timer = setTimeout(() => setPhase('pausing'), 0);
      }
    } else if (phase === 'pausing') {
      timer = setTimeout(() => setPhase('deleting'), 2000);
    } else {
      if (charCount > 0) {
        timer = setTimeout(() => setCharCount((c) => c - 1), 24);
      } else {
        timer = setTimeout(() => {
          setPhraseIdx((idx) => (idx + 1) % PHRASES.length);
          setPhase('typing');
        }, 120);
      }
    }

    return () => clearTimeout(timer);
  }, [animateEnabled, charCount, phase, phraseIdx]);

  if (!animateEnabled) {
    return (
      <span
        aria-label="Science, Engineering, Management, and Humanities"
        className="font-subheading text-xs sm:text-sm font-bold tracking-widest text-[#BF982E] uppercase"
      >
        SCIENCE &bull; ENGINEERING &bull; MANAGEMENT &bull; HUMANITIES
      </span>
    );
  }

  const visibleText = PHRASES[phraseIdx].slice(0, charCount);

  return (
    <span
      aria-label="Science, Engineering, Management, and Humanities"
      className="inline-flex items-center font-subheading text-xs sm:text-sm font-bold tracking-widest text-[#BF982E] uppercase min-h-[1.25rem]"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={phraseIdx}
          aria-hidden="true"
          initial={{ opacity: 0.7 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0.5 }}
          transition={{ duration: 0.2 }}
        >
          {visibleText}
        </motion.span>
      </AnimatePresence>
      <motion.span
        aria-hidden="true"
        animate={{ opacity: [1, 0, 1] }}
        transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
        className="ml-0.5 inline-block h-3.5 w-[2px] bg-[#7B1123]"
      />
    </span>
  );
}
