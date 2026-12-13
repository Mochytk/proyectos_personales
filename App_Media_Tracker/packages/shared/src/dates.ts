import type { Item } from './schema';

/** Hour of the day (local time) at which a date-only reminder fires. */
export const DEFAULT_REMINDER_HOUR = 9;

/** When the reminder for this item should fire, or undefined if it has none. */
export function reminderTime(
  item: Pick<Item, 'dueDate' | 'dueHasTime' | 'remind'>,
): number | undefined {
  if (!item.remind || item.dueDate === undefined) return undefined;
  if (item.dueHasTime) return item.dueDate;
  const d = new Date(item.dueDate);
  d.setHours(DEFAULT_REMINDER_HOUR, 0, 0, 0);
  return d.getTime();
}

export type DayBucket = 'overdue' | 'today' | 'tomorrow' | 'week' | 'later' | 'undated';

const startOfDay = (ts: number) => {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

/** Groups an item's due date relative to `now`. A date-only item is overdue only after its day ends. */
export function bucketFor(
  item: Pick<Item, 'dueDate' | 'dueHasTime'>,
  now: number = Date.now(),
): DayBucket {
  if (item.dueDate === undefined) return 'undated';
  const today = startOfDay(now);
  const dueDay = startOfDay(item.dueDate);
  const dayDiff = Math.round((dueDay - today) / 86_400_000);
  if (dayDiff < 0) return 'overdue';
  if (dayDiff === 0) return item.dueHasTime && item.dueDate < now ? 'overdue' : 'today';
  if (dayDiff === 1) return 'tomorrow';
  if (dayDiff <= 7) return 'week';
  return 'later';
}
