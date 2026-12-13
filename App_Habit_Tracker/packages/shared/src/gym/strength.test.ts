import { describe, expect, it } from 'vitest';
import { estimateOneRepMax, setVolume } from './strength';

describe('estimateOneRepMax (Epley)', () => {
  it('is weight × (1 + reps / 30)', () => {
    expect(estimateOneRepMax(100, 5)).toBeCloseTo(116.67, 2);
  });

  it('is the weight itself with one rep', () => {
    expect(estimateOneRepMax(100, 1)).toBe(100);
  });

  it('is not estimated with 0 reps or more than 12', () => {
    expect(estimateOneRepMax(100, 0)).toBeNull();
    expect(estimateOneRepMax(60, 13)).toBeNull();
    expect(estimateOneRepMax(60, 12)).toBeCloseTo(84, 5);
  });
});

describe('setVolume', () => {
  it('is reps × weight, and 0 for a warm-up set', () => {
    expect(setVolume({ reps: 8, weightKg: 22.5, isWarmup: false })).toBe(180);
    expect(setVolume({ reps: 8, weightKg: 22.5, isWarmup: true })).toBe(0);
  });
});
