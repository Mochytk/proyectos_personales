import { useEffect, useState } from 'react';

const RECHECK_MS = 60_000;

// The local date as "YYYY-MM-DD" (resolveStyle takes a local date, never the clock).
export function localDate(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// Today's local date, kept current every minute and when the app comes back to the front, so a
// weekly style change happens on Monday without a reload.
export function useToday(): string {
  const [today, setToday] = useState(localDate);
  useEffect(() => {
    const refresh = () => {
      setToday(localDate());
    };
    const timer = setInterval(refresh, RECHECK_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return today;
}
