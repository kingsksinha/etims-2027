import { useEffect, useState } from 'react';

interface CountdownResult {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isExpired: boolean;
}

function computeRemaining(targetDate: string): CountdownResult {
  const diff = new Date(targetDate).getTime() - Date.now();

  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true };
  }

  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    isExpired: false,
  };
}

/**
 * Countdown hook that calculates time remaining until a target date,
 * skipping state updates unless the displayed values actually changed.
 */
export function useCountdown(targetDate: string): CountdownResult {
  const [remaining, setRemaining] = useState<CountdownResult>(() => computeRemaining(targetDate));

  useEffect(() => {
    const id = setInterval(() => {
      const next = computeRemaining(targetDate);
      setRemaining((prev) => {
        if (
          prev.seconds === next.seconds &&
          prev.minutes === next.minutes &&
          prev.hours === next.hours &&
          prev.days === next.days &&
          prev.isExpired === next.isExpired
        ) {
          return prev;
        }
        return next;
      });
    }, 1_000);

    return () => clearInterval(id);
  }, [targetDate]);

  return remaining;
}
