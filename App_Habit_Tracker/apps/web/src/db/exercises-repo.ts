import { type Exercise, exerciseSchema } from '@habit-tracker/shared';
import type { HabitDb } from './db';
import { nowIso, writeRows } from './write';

export type NewExercise = Pick<Exercise, 'name' | 'muscleGroup' | 'equipment' | 'notes'>;

// Archived exercises stay in the history, records and charts; they only leave the pickers.
export function exercisesRepo(db: HabitDb) {
  async function write(exercise: Exercise, now: string): Promise<Exercise> {
    const [saved] = await writeRows(db, 'exercises', [exerciseSchema.parse(exercise)], now);
    return saved ?? exercise;
  }

  return {
    async list(): Promise<Exercise[]> {
      const rows = await db.exercises.filter((exercise) => exercise.deletedAt === null).toArray();
      return rows.sort(
        (a, b) =>
          Number(a.archivedAt !== null) - Number(b.archivedAt !== null) ||
          a.name.localeCompare(b.name, 'es'),
      );
    },
    save(input: NewExercise | Exercise): Promise<Exercise> {
      const now = nowIso();
      if ('id' in input) return write(input, now);
      return write(
        {
          ...input,
          id: crypto.randomUUID(),
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
          archivedAt: null,
        },
        now,
      );
    },
    async archive(id: string): Promise<void> {
      const exercise = await db.exercises.get(id);
      if (!exercise) throw new Error(`Exercise not found: ${id}`);
      const now = nowIso();
      await write({ ...exercise, archivedAt: now }, now);
    },
    async unarchive(id: string): Promise<void> {
      const exercise = await db.exercises.get(id);
      if (!exercise) throw new Error(`Exercise not found: ${id}`);
      await write({ ...exercise, archivedAt: null }, nowIso());
    },
  };
}
