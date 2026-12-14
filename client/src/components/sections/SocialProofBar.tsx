import { useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { GraduationCap, FileText, Hourglass } from 'lucide-react';
import Container from '../common/Container';
import { guardedFetch } from '../../utils/apiGuard';
import { parseDeadlineToIsoDate, useSiteConfig } from '../../context/SiteConfigContext';

function useCountUp(target: number, durationMs = 700, disabled = false): number {
  const [val, setVal] = useState(0);

  useEffect(() => {
    if (disabled) return;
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

  return disabled ? target : val;
}

export default function SocialProofBar() {
  const reduced = useReducedMotion();
  const { isEarlyFeeActive, terms, registrationStatus } = useSiteConfig();
  const [counts, setCounts] = useState<{ delegates: number; submissions: number } | null>(null);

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

  const [nowMs] = useState(() => Date.now());
  const daysLeft = useMemo(() => {
    const rawDeadline = isEarlyFeeActive ? terms.earlyDeadline : terms.finalDeadline;
    const iso = parseDeadlineToIsoDate(rawDeadline);
    if (!iso) return 0;
    return Math.max(
      0,
      Math.ceil((new Date(`${iso}T23:59:59+05:30`).getTime() - nowMs) / (1000 * 60 * 60 * 24)),
    );
  }, [isEarlyFeeActive, terms.earlyDeadline, terms.finalDeadline, nowMs]);

  const animDelegates = useCountUp(counts?.delegates ?? 0, 700, Boolean(reduced));
  const animSubmissions = useCountUp(counts?.submissions ?? 0, 700, Boolean(reduced));
  const animDays = useCountUp(daysLeft, 700, Boolean(reduced));

  return (
    <section aria-label="Live Conference Statistics" className="bg-white border-b border-[#E7E0D6]">
      {/* Live Counter Bar */}
      <div className="bg-[#5C1324] text-white py-3 px-4">
        <Container>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs sm:text-sm font-medium">
            {counts && (
              <>
                <span className="inline-flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-[#F3D993]" />
                  <span>
                    <strong className="font-mono font-black text-[#F3D993] tabular-nums">
                      {animDelegates}
                    </strong>{' '}
                    Registered Delegates
                  </span>
                </span>
                <span className="hidden sm:inline text-white/30">&bull;</span>
                <span className="inline-flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#F3D993]" />
                  <span>
                    <strong className="font-mono font-black text-[#F3D993] tabular-nums">
                      {animSubmissions}
                    </strong>{' '}
                    Papers Submitted
                  </span>
                </span>
                <span className="hidden sm:inline text-white/30">&bull;</span>
              </>
            )}
            <span className="inline-flex items-center gap-2">
              <Hourglass className="h-4 w-4 text-[#F3D993]" />
              <span>
                {!registrationStatus.isOpen ? (
                  'Registration · ' + registrationStatus.label
                ) : !daysLeft ? (
                  'Registration open'
                ) : (
                  <>
                    {isEarlyFeeActive ? 'Early registration ends in ' : 'Registration ends in '}
                    <strong className="font-mono font-black text-[#F3D993] tabular-nums">{animDays}</strong>
                    {daysLeft === 1 ? ' day' : ' days'}
                  </>
                )}
              </span>
            </span>
          </div>
        </Container>
      </div>
    </section>
  );
}
