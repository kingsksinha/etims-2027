import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { GraduationCap, FileText, Hourglass, ShieldCheck } from 'lucide-react';
import Container from '../common/Container';
import { guardedFetch } from '../../utils/apiGuard';

function useCountUp(target: number, durationMs = 700, disabled = false): number {
  const [val, setVal] = useState(disabled ? target : 0);

  useEffect(() => {
    if (disabled) {
      setVal(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      setVal(Math.round(target * p));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs, disabled]);

  return val;
}

const TRUST_BODIES = [
  { short: 'AICTE', full: 'All India Council for Technical Education', role: 'Approved by AICTE' },
  { short: 'DST Bihar', full: 'Dept. of Science & Technology, Govt. of Bihar', role: 'Approved by DST Bihar' },
  { short: 'BEU Patna', full: 'Bihar Engineering University', role: 'Affiliated with BEU Patna' },
  { short: 'SBTE Bihar', full: 'State Board of Technical Education', role: 'Affiliated with SBTE Bihar' },
  { short: 'AKU Patna', full: 'Aryabhatta Knowledge University', role: 'Affiliated with AKU Patna' },
];

export default function SocialProofBar() {
  const reduced = useReducedMotion();
  const [counts, setCounts] = useState({ delegates: 0, submissions: 0 });

  useEffect(() => {
    let active = true;
    guardedFetch('/api/contact?resource=stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.success) {
          setCounts({
            delegates: Number(data.delegatesCount || 0),
            submissions: Number(data.submissionsCount || 0),
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const earlyDays = Math.max(
    0,
    Math.ceil((new Date('2027-06-20T00:00:00+05:30').getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  );

  const animDelegates = useCountUp(counts.delegates, 700, Boolean(reduced));
  const animSubmissions = useCountUp(counts.submissions, 700, Boolean(reduced));
  const animDays = useCountUp(earlyDays, 700, Boolean(reduced));

  return (
    <section aria-label="Live Conference Statistics and Institutional Accreditations" className="bg-white border-b border-[#E7E0D6]">
      {/* Live Counter Bar */}
      <div className="bg-[#5C1324] text-white py-3 px-4">
        <Container>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs sm:text-sm font-medium">
            <span className="inline-flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-[#F3D993]" />
              <span>
                <strong className="font-mono font-black text-[#F3D993] tabular-nums">{animDelegates}</strong>{' '}
                Registered Delegates
              </span>
            </span>
            <span className="hidden sm:inline text-white/30">&bull;</span>
            <span className="inline-flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#F3D993]" />
              <span>
                <strong className="font-mono font-black text-[#F3D993] tabular-nums">{animSubmissions}</strong>{' '}
                Papers Submitted
              </span>
            </span>
            <span className="hidden sm:inline text-white/30">&bull;</span>
            <span className="inline-flex items-center gap-2">
              <Hourglass className="h-4 w-4 text-[#F3D993]" />
              <span>
                Early Bird Ends in{' '}
                <strong className="font-mono font-black text-[#F3D993] tabular-nums">{animDays}</strong> Days
              </span>
            </span>
          </div>
        </Container>
      </div>

      {/* Institutional Trust Badges */}
      <div className="py-4 px-4 bg-[#FAF8F5]/80">
        <Container>
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-5">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#78716C]">
              Recognized &amp; Affiliated:
            </span>
            {TRUST_BODIES.map((body) => (
              <div
                key={body.short}
                title={body.role}
                aria-label={body.role}
                className="group inline-flex items-center gap-1.5 rounded-xl border border-[#E7E0D6] bg-white px-3 py-1.5 text-xs font-bold text-[#78716C] grayscale hover:grayscale-0 hover:text-[#7B1123] hover:border-[#BF982E] hover:scale-105 transition-all duration-200 shadow-2xs cursor-default"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#BF982E]" />
                <span>{body.short}</span>
              </div>
            ))}
          </div>
        </Container>
      </div>
    </section>
  );
}
