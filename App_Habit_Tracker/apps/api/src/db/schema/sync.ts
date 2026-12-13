import {
  type AnyPgColumn,
  bigint,
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  pgSequence,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

// The synced tables (docs/modelo-de-datos.md, ADR 0006). Fields mirror the shared Zod
// schemas in packages/shared, plus user_id and server_seq, which exist only here. No
// foreign keys between synced tables: rows arrive in any order and are soft-deleted.

// The pull cursor: every accepted write gets the next value.
export const syncSeq = pgSequence('sync_seq');

const timestamps = () => ({
  createdAt: timestamp({ withTimezone: true }).notNull(),
  updatedAt: timestamp({ withTimezone: true }).notNull(),
  deletedAt: timestamp({ withTimezone: true }),
});

function synced<T extends Record<string, unknown>>(columns: T) {
  return {
    userId: text().notNull(),
    id: uuid().notNull(),
    ...timestamps(),
    serverSeq: bigint({ mode: 'number' }).notNull(),
    ...columns,
  };
}

// Every synced table is keyed by (user_id, id) and pulled by (user_id, server_seq).
function keys(name: string) {
  return (table: { userId: AnyPgColumn; id: AnyPgColumn; serverSeq: AnyPgColumn }) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index(`${name}_user_id_server_seq_idx`).on(table.userId, table.serverSeq),
  ];
}

export const userSettings = pgTable(
  'user_settings',
  synced({
    timeZone: text().notNull(),
    dayCutoffHour: smallint().notNull(),
    style: text().notNull(),
  }),
  keys('user_settings'),
);

export const anchors = pgTable(
  'anchors',
  synced({
    name: text().notNull(),
    sortOrder: integer().notNull(),
    archivedAt: timestamp({ withTimezone: true }),
  }),
  keys('anchors'),
);

export const habits = pgTable(
  'habits',
  synced({
    name: text().notNull(),
    description: text(),
    mode: text().notNull(),
    weeklyQuota: smallint(),
    weekdays: smallint().array().notNull(),
    startsOn: date({ mode: 'string' }).notNull(),
    anchorId: uuid().notNull(),
    color: text().notNull(),
    icon: text(),
    sortOrder: integer().notNull(),
    archivedAt: timestamp({ withTimezone: true }),
  }),
  keys('habits'),
);

export const checkIns = pgTable(
  'check_ins',
  synced({
    habitId: uuid().notNull(),
    localDate: date({ mode: 'string' }).notNull(),
    status: text().notNull(),
    skipReason: text(),
    note: text(),
    value: doublePrecision(),
  }),
  keys('check_ins'),
);

export const weeklyQuotaOverrides = pgTable(
  'weekly_quota_overrides',
  synced({
    habitId: uuid().notNull(),
    weekStart: date({ mode: 'string' }).notNull(),
    quota: smallint().notNull(),
  }),
  keys('weekly_quota_overrides'),
);

export const weeklyReviews = pgTable(
  'weekly_reviews',
  synced({
    weekStart: date({ mode: 'string' }).notNull(),
    reflection: text(),
    completedAt: timestamp({ withTimezone: true }),
  }),
  keys('weekly_reviews'),
);

// Gym and body (phase 3, docs/catalogo-gym.md). Same pattern: no foreign keys.

export const exercises = pgTable(
  'exercises',
  synced({
    name: text().notNull(),
    muscleGroup: text().notNull(),
    equipment: text().notNull(),
    notes: text(),
    archivedAt: timestamp({ withTimezone: true }),
  }),
  keys('exercises'),
);

export const routines = pgTable(
  'routines',
  synced({
    name: text().notNull(),
    notes: text(),
    sortOrder: integer().notNull(),
    archivedAt: timestamp({ withTimezone: true }),
  }),
  keys('routines'),
);

export const routineExercises = pgTable(
  'routine_exercises',
  synced({
    routineId: uuid().notNull(),
    exerciseId: uuid().notNull(),
    position: integer().notNull(),
    targetSets: smallint().notNull(),
    targetRepsMin: smallint().notNull(),
    targetRepsMax: smallint().notNull(),
    restSeconds: smallint().notNull(),
  }),
  keys('routine_exercises'),
);

export const workoutSessions = pgTable(
  'workout_sessions',
  synced({
    routineId: uuid(),
    localDate: date({ mode: 'string' }).notNull(),
    startedAt: timestamp({ withTimezone: true }).notNull(),
    endedAt: timestamp({ withTimezone: true }),
    notes: text(),
  }),
  keys('workout_sessions'),
);

export const sessionExercises = pgTable(
  'session_exercises',
  synced({
    sessionId: uuid().notNull(),
    exerciseId: uuid().notNull(),
    position: integer().notNull(),
    notes: text(),
  }),
  keys('session_exercises'),
);

export const workoutSets = pgTable(
  'workout_sets',
  synced({
    sessionExerciseId: uuid().notNull(),
    position: integer().notNull(),
    reps: smallint().notNull(),
    weightKg: doublePrecision().notNull(),
    rpe: doublePrecision(),
    isWarmup: boolean().notNull(),
    completedAt: timestamp({ withTimezone: true }),
  }),
  keys('workout_sets'),
);

export const metricTypes = pgTable(
  'metric_types',
  synced({
    key: text().notNull(),
    name: text().notNull(),
    unit: text().notNull(),
    sortOrder: integer().notNull(),
    archivedAt: timestamp({ withTimezone: true }),
  }),
  keys('metric_types'),
);

export const bodyMetrics = pgTable(
  'body_metrics',
  synced({
    metricTypeId: uuid().notNull(),
    localDate: date({ mode: 'string' }).notNull(),
    value: doublePrecision().notNull(),
  }),
  keys('body_metrics'),
);
