import { weekStart } from '../dates/calendar';
import type { LocalDate } from '../dates/local-date';
import { isWorkingSet, type LoggedSet, roundTo2, setVolume } from './strength';

// Volume per week (Monday to Sunday of the session's local date), oldest week first.
export function volumeByWeek(sets: LoggedSet[]): { weekStart: LocalDate; volume: number }[] {
  const weeks = new Map<LocalDate, number>();
  for (const set of sets) {
    if (!isWorkingSet(set)) continue;
    const week = weekStart(set.localDate);
    weeks.set(week, (weeks.get(week) ?? 0) + setVolume(set));
  }
  return [...weeks]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([week, volume]) => ({ weekStart: week, volume: roundTo2(volume) }));
}
