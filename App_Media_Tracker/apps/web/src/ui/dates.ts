const pad = (n: number) => String(n).padStart(2, '0');

/** "DD-MM-AAAA" in local time. */
export const formatDate = (ts: number): string => {
  const d = new Date(ts);
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${String(d.getFullYear())}`;
};

/** "HH:MM" in local time. */
export const formatTime = (ts: number): string => {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/**
 * Local timestamp for "DD-MM-AAAA" (also with / or .) and an optional "HH:MM";
 * undefined when either is malformed or the day does not exist (31-02-2026).
 */
export function parseDateTime(date: string, time = ''): number | undefined {
  const d = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(date.trim());
  const t = time === '' ? ['', '0', '0'] : /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return undefined;
  const [day, month, year, hour, minute] = [d[1], d[2], d[3], t[1], t[2]].map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  const at = new Date(year, month - 1, day, hour, minute);
  const valid =
    at.getFullYear() === year &&
    at.getMonth() === month - 1 &&
    at.getDate() === day &&
    at.getHours() === hour &&
    at.getMinutes() === minute;
  return valid ? at.getTime() : undefined;
}
