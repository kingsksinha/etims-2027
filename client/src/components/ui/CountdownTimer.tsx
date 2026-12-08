import { memo } from 'react';
import { useCountdown } from '../../hooks/useCountdown';
import { CONFERENCE } from '../../utils/constants';
import { padZero } from '../../utils/formatters';

interface CountdownTimerProps {
  targetDate?: string;
  variant?: 'light' | 'dark';
}

interface TimeBoxProps {
  value: number;
  label: string;
  variant: 'light' | 'dark';
}

const TimeBox = memo(function TimeBox({ value, label, variant }: TimeBoxProps) {
  const isDark = variant === 'dark';

  return (
    <div className="flex flex-col items-center">
      <div
        className={`relative flex h-11 w-11 sm:h-13 sm:w-13 items-center justify-center rounded-xl backdrop-blur-md border shadow-xs ${
          isDark
            ? 'bg-white/12 border-[#BF982E]/50 text-white'
            : 'bg-gradient-to-b from-white to-[#FDF2F4] border-[#7B1123]/25 text-[#7B1123]'
        }`}
      >
        <span
          className={`font-heading text-lg sm:text-xl font-black tracking-tight tabular-nums ${
            isDark ? 'text-white' : 'text-[#7B1123]'
          }`}
        >
          {padZero(value)}
        </span>
      </div>
      <span
        className={`mt-1 text-[9.5px] sm:text-[10px] font-mono font-bold uppercase tracking-wider ${
          isDark ? 'text-[#F3D993]' : 'text-[#57534E]'
        }`}
      >
        {label}
      </span>
    </div>
  );
});

export default function CountdownTimer({
  targetDate = CONFERENCE.countdownTarget,
  variant = 'light',
}: CountdownTimerProps) {
  const { days, hours, minutes, seconds, isExpired } = useCountdown(targetDate);
  const isDark = variant === 'dark';

  if (isExpired) {
    return (
      <div
        className={`rounded-xl border px-5 py-3 text-center ${
          isDark
            ? 'border-[#BF982E]/40 bg-white/10 text-[#F3D993]'
            : 'border-[#7B1123]/30 bg-[#FAF8F5] text-[#7B1123]'
        }`}
      >
        <p className="font-heading text-sm sm:text-base font-bold">
          The ETIMS 2027 Conference is Now Live!
        </p>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center gap-1.5 sm:gap-2.5">
      <TimeBox value={days} label="Days" variant={variant} />
      <span className={`mb-4 font-heading text-lg sm:text-xl font-bold ${isDark ? 'text-[#F3D993]/80' : 'text-[#BF982E]/80'}`}>
        :
      </span>
      <TimeBox value={hours} label="Hours" variant={variant} />
      <span className={`mb-4 font-heading text-lg sm:text-xl font-bold ${isDark ? 'text-[#F3D993]/80' : 'text-[#BF982E]/80'}`}>
        :
      </span>
      <TimeBox value={minutes} label="Mins" variant={variant} />
      <span className={`mb-4 font-heading text-lg sm:text-xl font-bold ${isDark ? 'text-[#F3D993]/80' : 'text-[#BF982E]/80'}`}>
        :
      </span>
      <TimeBox value={seconds} label="Secs" variant={variant} />
    </div>
  );
}
