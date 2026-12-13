import type { LocalDate } from '../dates/local-date';

// A set as the calculations see it: flattened with its session and exercise.
export interface LoggedSet {
  sessionId: string;
  localDate: LocalDate;
  exerciseId: string;
  reps: number;
  weightKg: number;
  isWarmup: boolean;
  completedAt: string | null;
}

// Warm-up sets and planned sets that were never done count for nothing.
export function isWorkingSet(set: Pick<LoggedSet, 'isWarmup' | 'completedAt'>): boolean {
  return !set.isWarmup && set.completedAt !== null;
}

// Epley: weight × (1 + reps / 30). Past 12 reps the estimate drifts too far to show.
export function estimateOneRepMax(weightKg: number, reps: number): number | null {
  if (reps < 1 || reps > 12) return null;
  if (reps === 1) return weightKg;
  return weightKg * (1 + reps / 30);
}

export function setVolume(set: Pick<LoggedSet, 'reps' | 'weightKg' | 'isWarmup'>): number {
  return set.isWarmup ? 0 : set.reps * set.weightKg;
}

export function roundTo2(value: number): number {
  return Math.round(value * 100) / 100;
}
