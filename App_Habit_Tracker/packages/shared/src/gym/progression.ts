import { isWorkingSet } from './strength';

// docs/catalogo-gym.md: when every set reaches the top of the rep range, the weight goes
// up next session. Looks at the first `targetSets` working sets of the last session.
export function shouldIncreaseWeight(
  sets: { reps: number; isWarmup: boolean; completedAt: string | null }[],
  target: { targetSets: number; targetRepsMax: number },
): boolean {
  const working = sets.filter(isWorkingSet).slice(0, target.targetSets);
  return (
    working.length === target.targetSets && working.every((set) => set.reps >= target.targetRepsMax)
  );
}
