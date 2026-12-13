import { describe, expect, it } from 'vitest';
import { parseLocalDate as d } from '../dates/local-date';
import { lastPerformance, personalRecords } from './records';
import type { LoggedSet } from './strength';

function set(overrides: Partial<LoggedSet>): LoggedSet {
  return {
    sessionId: 's1',
    localDate: d('2026-12-14'),
    exerciseId: 'squat',
    reps: 8,
    weightKg: 60,
    isWarmup: false,
    completedAt: '2026-12-14T21:00:00.000Z',
    ...overrides,
  };
}

describe('personalRecords', () => {
  it('ignores warm-up sets and sets that were never completed', () => {
    const records = personalRecords([
      set({ weightKg: 100, isWarmup: true }),
      set({ weightKg: 120, completedAt: null }),
      set({ weightKg: 60, reps: 5 }),
    ]);
    expect(records.get('squat')).toMatchObject({ maxWeightKg: 60, maxReps: 5 });
    expect(records.get('squat')?.maxOneRepMax).toBeCloseTo(70, 5);
  });

  it('takes the session volume of the best session, not the sum of all', () => {
    const records = personalRecords([
      set({ sessionId: 's1', reps: 8, weightKg: 60 }),
      set({ sessionId: 's1', reps: 8, weightKg: 60 }),
      set({ sessionId: 's2', localDate: d('2026-12-16'), reps: 10, weightKg: 60 }),
    ]);
    expect(records.get('squat')?.maxSessionVolume).toBe(960);
  });

  it('tracks the most reps for bodyweight exercises without added load', () => {
    const records = personalRecords([
      set({ exerciseId: 'pull-up', weightKg: 0, reps: 8 }),
      set({ exerciseId: 'pull-up', weightKg: 0, reps: 12 }),
    ]);
    expect(records.get('pull-up')).toEqual({
      maxWeightKg: 0,
      maxOneRepMax: 0,
      maxSessionVolume: 0,
      maxReps: 12,
    });
  });

  it('has no 1RM when every set had more than 12 reps', () => {
    const records = personalRecords([set({ reps: 15 })]);
    expect(records.get('squat')?.maxOneRepMax).toBeNull();
  });

  it('has no entry for an exercise without completed working sets', () => {
    expect(personalRecords([set({ isWarmup: true })]).has('squat')).toBe(false);
  });
});

describe('lastPerformance', () => {
  const sets = [
    set({ sessionId: 'old', localDate: d('2026-12-10'), reps: 6 }),
    set({
      sessionId: 'last',
      localDate: d('2026-12-12'),
      reps: 8,
      completedAt: '2026-12-12T21:05:00.000Z',
    }),
    set({
      sessionId: 'last',
      localDate: d('2026-12-12'),
      reps: 7,
      completedAt: '2026-12-12T21:09:00.000Z',
    }),
    set({ sessionId: 'last', localDate: d('2026-12-12'), isWarmup: true, weightKg: 20 }),
    set({ sessionId: 'now', localDate: d('2026-12-15'), reps: 9 }),
  ];

  it('returns the completed working sets of the latest other session, in order', () => {
    expect(lastPerformance(sets, 'squat', 'now')).toEqual({
      localDate: '2026-12-12',
      sets: [
        { reps: 8, weightKg: 60 },
        { reps: 7, weightKg: 60 },
      ],
    });
  });

  it('includes the latest session when nothing is excluded', () => {
    expect(lastPerformance(sets, 'squat', null)?.localDate).toBe('2026-12-15');
  });

  it('returns null for an exercise never done', () => {
    expect(lastPerformance(sets, 'bench', null)).toBeNull();
  });
});
