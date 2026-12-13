import {
  anchorSchema,
  DEFAULT_DAY_CUTOFF_HOUR,
  DEFAULT_STYLE,
  DEFAULT_TIME_ZONE,
  exerciseSchema,
  seedId,
  userSettingsSchema,
} from '@habit-tracker/shared';
import { EXERCISE_CATALOG } from '../gym/exercise-catalog';
import type { HabitDb } from './db';
import { writeRows } from './write';

// The slugs are part of the sync contract: they give every device the same ids.
export const DEFAULT_ANCHORS = [
  { slug: 'wake-up', name: 'Al despertar' },
  { slug: 'morning', name: 'Mañana' },
  { slug: 'after-lunch', name: 'Después de almorzar' },
  { slug: 'afternoon', name: 'Tarde' },
  { slug: 'evening', name: 'Noche' },
  { slug: 'before-bed', name: 'Antes de dormir' },
  { slug: 'after-workout', name: 'Después de entrenar' },
] as const;

// Seed rows carry the oldest possible date, so an edit made on any device beats the
// untouched copy another device creates later (last write wins, ADR 0006).
export const SEED_TIMESTAMP = '2000-01-01T00:00:00.000Z';

export function settingsId(): Promise<string> {
  return seedId('user_settings', 'default');
}

// Creates whatever is missing: settings, anchors and the exercise catalogue. A default row
// the user renamed or deleted stays as is.
export async function ensureDefaults(db: HabitDb): Promise<void> {
  const settings = await settingsId();
  const anchorIds = await Promise.all(DEFAULT_ANCHORS.map(({ slug }) => seedId('anchor', slug)));
  const exerciseIds = await Promise.all(
    EXERCISE_CATALOG.map(({ slug }) => seedId('exercise', slug)),
  );
  const seed = { createdAt: SEED_TIMESTAMP, updatedAt: SEED_TIMESTAMP, deletedAt: null };

  await db.transaction('rw', db.userSettings, db.anchors, db.exercises, db.outbox, async () => {
    if (!(await db.userSettings.get(settings))) {
      const row = userSettingsSchema.parse({
        ...seed,
        id: settings,
        timeZone: DEFAULT_TIME_ZONE,
        dayCutoffHour: DEFAULT_DAY_CUTOFF_HOUR,
        style: DEFAULT_STYLE,
      });
      await writeRows(db, 'userSettings', [row], SEED_TIMESTAMP);
    }

    const existing = await db.anchors.bulkGet(anchorIds);
    const missing = DEFAULT_ANCHORS.flatMap(({ name }, sortOrder) => {
      const id = anchorIds[sortOrder];
      if (id === undefined || existing[sortOrder]) return [];
      return [anchorSchema.parse({ ...seed, id, name, sortOrder, archivedAt: null })];
    });
    if (missing.length > 0) await writeRows(db, 'anchors', missing, SEED_TIMESTAMP);

    const existingExercises = await db.exercises.bulkGet(exerciseIds);
    const missingExercises = EXERCISE_CATALOG.flatMap(({ name, muscleGroup, equipment }, i) => {
      const id = exerciseIds[i];
      if (id === undefined || existingExercises[i]) return [];
      return [
        exerciseSchema.parse({
          ...seed,
          id,
          name,
          muscleGroup,
          equipment,
          notes: null,
          archivedAt: null,
        }),
      ];
    });
    if (missingExercises.length > 0) {
      await writeRows(db, 'exercises', missingExercises, SEED_TIMESTAMP);
    }
  });
}
