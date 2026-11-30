import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const PHRASES = [
  'SCIENCE',
  'ENGINEERING',
  'MANAGEMENT',
  'HUMANITIES',
  'SCIENCE • ENGINEERING • MANAGEMENT • HUMANITIES',
];

export default function TypewriterSubtitle() {
  const shouldReduceMotion = useReducedMotion();
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const [isVisible, setIsVisible] = useState(true);
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [phase, setPhase] = useState<'typing' | 'pausing' | 'deleting'>('typing');

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const animateEnabled = isVisible && !shouldReduceMotion;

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

  if (shouldReduceMotion) {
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
      ref={containerRef}
      aria-label="Science, Engineering, Management, and Humanities"
      className="font-subheading text-xs sm:text-sm font-bold tracking-widest text-[#BF982E] uppercase min-h-[1.25rem] inline-block"
    >
      <span aria-hidden="true">{visibleText}</span>
      <motion.span
        aria-hidden="true"
        animate={{ opacity: [1, 0, 1] }}
        transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
        className="ml-0.5 inline-block align-middle h-3.5 w-[2px] bg-[#7B1123]"
      />
    </span>
  );
}
