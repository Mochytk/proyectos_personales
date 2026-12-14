import type { LocalDate } from '../dates/local-date';
import { estimateOneRepMax, isWorkingSet, type LoggedSet, roundTo2, setVolume } from './strength';

export interface ExerciseRecords {
  maxWeightKg: number;
  // null when no set had between 1 and 12 reps.
  maxOneRepMax: number | null;
  maxSessionVolume: number;
  // The useful record for bodyweight exercises, where weight and volume stay at 0.
  maxReps: number;
}

export function personalRecords(sets: LoggedSet[]): Map<string, ExerciseRecords> {
  const records = new Map<string, ExerciseRecords>();
  const sessionVolumes = new Map<string, number>();
  for (const set of sets) {
    if (!isWorkingSet(set)) continue;
    const current = records.get(set.exerciseId) ?? {
      maxWeightKg: 0,
      maxOneRepMax: null,
      maxSessionVolume: 0,
      maxReps: 0,
    };
    const oneRepMax = estimateOneRepMax(set.weightKg, set.reps);
    const key = `${set.exerciseId}\u0000${set.sessionId}`;
    const sessionVolume = (sessionVolumes.get(key) ?? 0) + setVolume(set);
    sessionVolumes.set(key, sessionVolume);
    records.set(set.exerciseId, {
      maxWeightKg: Math.max(current.maxWeightKg, set.weightKg),
      maxOneRepMax:
        oneRepMax === null ? current.maxOneRepMax : Math.max(current.maxOneRepMax ?? 0, oneRepMax),
      maxSessionVolume: Math.max(current.maxSessionVolume, roundTo2(sessionVolume)),
      maxReps: Math.max(current.maxReps, set.reps),
    });
  }
  return records;
}

export interface LastPerformance {
  localDate: LocalDate;
  sets: { reps: number; weightKg: number }[];
}

// "La última vez": the working sets of the most recent session with this exercise,
// leaving out the session in progress.
export function lastPerformance(
  sets: LoggedSet[],
  exerciseId: string,
  excludeSessionId: string | null,
): LastPerformance | null {
  const candidates = sets.filter(
    (set) =>
      set.exerciseId === exerciseId && set.sessionId !== excludeSessionId && isWorkingSet(set),
  );
  const latest = candidates.reduce<LoggedSet | null>((best, set) => {
    if (best === null) return set;
    if (set.localDate !== best.localDate) return set.localDate > best.localDate ? set : best;
    return (set.completedAt ?? '') > (best.completedAt ?? '') ? set : best;
  }, null);
  if (latest === null) return null;
  const sessionSets = candidates
    .filter((set) => set.sessionId === latest.sessionId)
    .sort((a, b) => (a.completedAt ?? '').localeCompare(b.completedAt ?? ''));
  return {
    localDate: latest.localDate,
    sets: sessionSets.map(({ reps, weightKg }) => ({ reps, weightKg })),
  };
}
