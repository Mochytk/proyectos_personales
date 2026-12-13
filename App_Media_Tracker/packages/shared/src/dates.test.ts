import { describe, expect, it } from 'vitest';
import { bucketFor, reminderTime } from './dates';

// Local timestamp, as the old fromInputs built it (month is 1-based here).
const at = (date: string, time = '') => {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const [hh, mm] = time ? (time.split(':').map(Number) as [number, number]) : [0, 0];
  return { dueDate: new Date(y, m - 1, d, hh, mm).getTime(), dueHasTime: time !== '' };
};

describe('reminderTime', () => {
  it('uses the exact time when there is one', () => {
    const due = at('2026-10-09', '14:30');
    expect(reminderTime({ ...due, remind: true })).toBe(due.dueDate);
  });

  it('fires at 09:00 for date-only items', () => {
    const due = at('2026-10-09');
    expect(new Date(reminderTime({ ...due, remind: true }) ?? NaN).getHours()).toBe(9);
  });

  it('returns undefined without a reminder or a date', () => {
    expect(reminderTime({ dueDate: 1, remind: false })).toBeUndefined();
    expect(reminderTime({ remind: true })).toBeUndefined();
  });
});

describe('bucketFor', () => {
  const now = new Date(2026, 9, 9, 15, 0).getTime();
  const bucket = (date: string, time = '') => bucketFor(at(date, time), now);

  it('groups relative to today', () => {
    expect(bucket('2026-10-08')).toBe('overdue');
    expect(bucket('2026-10-09')).toBe('today');
    expect(bucket('2026-10-10')).toBe('tomorrow');
    expect(bucket('2026-10-16')).toBe('week');
    expect(bucket('2026-10-17')).toBe('later');
    expect(bucketFor({}, now)).toBe('undated');
  });

  it('a date-only item is not overdue until its day ends, a timed one is once the hour passes', () => {
    expect(bucket('2026-10-09')).toBe('today');
    expect(bucket('2026-10-09', '10:00')).toBe('overdue');
    expect(bucket('2026-10-09', '18:00')).toBe('today');
  });
});
