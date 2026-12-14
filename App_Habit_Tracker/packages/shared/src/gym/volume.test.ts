import { describe, expect, it } from 'vitest';
import { parseLocalDate as d } from '../dates/local-date';
import type { LoggedSet } from './strength';
import { volumeByWeek } from './volume';

function set(localDate: string, overrides: Partial<LoggedSet> = {}): LoggedSet {
  return {
    sessionId: localDate,
    localDate: d(localDate),
    exerciseId: 'squat',
    reps: 10,
    weightKg: 50,
    isWarmup: false,
    completedAt: `${localDate}T21:00:00.000Z`,
    ...overrides,
  };
}

describe('volumeByWeek', () => {
  it('puts a Sunday and the next Monday in different weeks, sorted by week', () => {
    expect(volumeByWeek([set('2026-12-21'), set('2026-12-20'), set('2026-12-14')])).toEqual([
      { weekStart: '2026-12-14', volume: 1000 },
      { weekStart: '2026-12-21', volume: 500 },
    ]);
  });

  it('leaves out warm-up and unfinished sets', () => {
    const sets = [set('2026-12-15', { isWarmup: true }), set('2026-12-15', { completedAt: null })];
    expect(volumeByWeek(sets)).toEqual([]);
  });

  it('rounds the sum to two decimals', () => {
    const sets = [
      set('2026-12-15', { reps: 1, weightKg: 0.1 }),
      set('2026-12-15', { reps: 2, weightKg: 0.1 }),
    ];
    expect(volumeByWeek(sets)[0]?.volume).toBe(0.3);
  });
});
