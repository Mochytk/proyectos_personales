import { describe, expect, it } from 'vitest';
import { shouldIncreaseWeight } from './progression';

const done = '2026-12-14T21:00:00.000Z';
const work = (reps: number) => ({ reps, isWarmup: false, completedAt: done });
const target = { targetSets: 3, targetRepsMax: 8 };

describe('shouldIncreaseWeight', () => {
  it('is true when every target set reached the top of the range', () => {
    expect(shouldIncreaseWeight([work(8), work(8), work(9)], target)).toBe(true);
  });

  it('is false when one set fell short', () => {
    expect(shouldIncreaseWeight([work(8), work(7), work(8)], target)).toBe(false);
  });

  it('is false with fewer sets than the target', () => {
    expect(shouldIncreaseWeight([work(8), work(8)], target)).toBe(false);
  });

  it('does not count warm-up or unfinished sets', () => {
    const sets = [
      { reps: 12, isWarmup: true, completedAt: done },
      work(8),
      work(8),
      { reps: 8, isWarmup: false, completedAt: null },
    ];
    expect(shouldIncreaseWeight(sets, target)).toBe(false);
  });
});
