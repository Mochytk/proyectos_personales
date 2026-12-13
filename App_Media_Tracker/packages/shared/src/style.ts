import { STYLES } from './schema';
import type { StyleSetting } from './schema';

const DAY_MS = 86_400_000;
const ANCHOR_DAY = Date.UTC(2026, 10, 23) / DAY_MS; // a Monday: week 0 is `estante` (ADR 0010)

/**
 * The style to draw. `today` is a local date "YYYY-MM-DD" (never read from the system clock, so
 * the result does not depend on the timezone). With `rotate` it changes every Monday.
 */
export function resolveStyle(setting: StyleSetting, today: string): (typeof STYLES)[number] {
  if (setting !== 'rotate') return setting;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today);
  if (!m) throw new RangeError(`Not a local date: ${today}`);
  const day = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY_MS;
  const week = Math.floor((day - ANCHOR_DAY) / 7);
  return STYLES[((week % STYLES.length) + STYLES.length) % STYLES.length] ?? 'estante';
}
