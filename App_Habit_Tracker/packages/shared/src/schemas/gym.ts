import { z } from 'zod';
import { localDateSchema, syncColumns } from './sync-columns';

// Gym and body tables (docs/modelo-de-datos.md, docs/catalogo-gym.md). Messages are
// user-facing (Chilean Spanish).

const nullableDatetime = z.iso.datetime().nullable();
const notes = z.string().trim().max(280, 'Máximo 280 caracteres.').nullable();
// Postgres integer columns; a larger number would fail the whole push batch.
const int32 = z.int32();

// At most two decimals. Compared with a tolerance because 22.55 * 100 is 2254.9999…
function hasAtMostTwoDecimals(value: number): boolean {
  return Math.abs(value * 100 - Math.round(value * 100)) < 1e-9;
}
const TWO_DECIMALS = 'Máximo dos decimales.';

export const muscleGroupSchema = z.enum([
  'pecho',
  'espalda',
  'hombros',
  'biceps',
  'triceps',
  'cuadriceps',
  'isquiotibiales',
  'gluteos',
  'pantorrillas',
  'core',
]);
export type MuscleGroup = z.infer<typeof muscleGroupSchema>;

export const equipmentSchema = z.enum(['free_weight', 'machine', 'bodyweight']);
export type Equipment = z.infer<typeof equipmentSchema>;

export const exerciseSchema = z.object({
  ...syncColumns,
  name: z.string().trim().min(1, 'Escribe un nombre.').max(60, 'Máximo 60 caracteres.'),
  muscleGroup: muscleGroupSchema,
  equipment: equipmentSchema,
  notes,
  archivedAt: nullableDatetime,
});
export type Exercise = z.infer<typeof exerciseSchema>;

export const routineSchema = z.object({
  ...syncColumns,
  name: z.string().trim().min(1, 'Escribe un nombre.').max(40, 'Máximo 40 caracteres.'),
  notes,
  sortOrder: int32,
  archivedAt: nullableDatetime,
});
export type Routine = z.infer<typeof routineSchema>;

const repsTarget = z.number().int().min(1).max(100);

export const routineExerciseSchema = z
  .object({
    ...syncColumns,
    routineId: z.uuid(),
    exerciseId: z.uuid(),
    position: int32.min(0),
    targetSets: z.number().int().min(1, 'Entre 1 y 10 series.').max(10, 'Entre 1 y 10 series.'),
    targetRepsMin: repsTarget,
    targetRepsMax: repsTarget,
    restSeconds: z.number().int().min(0).max(600, 'Máximo 600 segundos.'),
  })
  .superRefine((item, ctx) => {
    if (item.targetRepsMin > item.targetRepsMax) {
      ctx.addIssue({
        code: 'custom',
        path: ['targetRepsMin'],
        message: 'El mínimo no puede ser mayor que el máximo.',
        input: item.targetRepsMin,
      });
    }
  });
export type RoutineExercise = z.infer<typeof routineExerciseSchema>;

export const workoutSessionSchema = z
  .object({
    ...syncColumns,
    // null: a session started without a routine.
    routineId: z.uuid().nullable(),
    localDate: localDateSchema,
    startedAt: z.iso.datetime(),
    // null: still in progress.
    endedAt: nullableDatetime,
    notes,
  })
  .superRefine((session, ctx) => {
    if (session.endedAt !== null && Date.parse(session.endedAt) < Date.parse(session.startedAt)) {
      ctx.addIssue({
        code: 'custom',
        path: ['endedAt'],
        message: 'La sesión no puede terminar antes de empezar.',
        input: session.endedAt,
      });
    }
  });
export type WorkoutSession = z.infer<typeof workoutSessionSchema>;

export const sessionExerciseSchema = z.object({
  ...syncColumns,
  sessionId: z.uuid(),
  exerciseId: z.uuid(),
  position: int32.min(0),
  notes,
});
export type SessionExercise = z.infer<typeof sessionExerciseSchema>;

export const workoutSetSchema = z.object({
  ...syncColumns,
  sessionExerciseId: z.uuid(),
  position: int32.min(0),
  reps: z.number().int('Las repeticiones son un número entero.').min(0).max(100, 'Máximo 100.'),
  // On dumbbells, one dumbbell; on bodyweight exercises, the added load (0 without one).
  weightKg: z
    .number()
    .min(0, 'El peso no puede ser negativo.')
    .max(1000, 'Máximo 1000 kg.')
    .refine(hasAtMostTwoDecimals, TWO_DECIMALS),
  rpe: z
    .number()
    .min(1)
    .max(10)
    .refine((rpe) => Number.isInteger(rpe * 2), 'El RPE va de 1 a 10, en pasos de 0,5.')
    .nullable(),
  // Warm-up sets count for neither volume nor records.
  isWarmup: z.boolean(),
  // null: planned but not done yet.
  completedAt: nullableDatetime,
});
export type WorkoutSet = z.infer<typeof workoutSetSchema>;

export const metricUnitSchema = z.enum(['kg', 'cm']);
export type MetricUnit = z.infer<typeof metricUnitSchema>;

export const metricTypeSchema = z.object({
  ...syncColumns,
  key: z.string().regex(/^[a-z0-9_]{1,40}$/),
  name: z.string().trim().min(1, 'Escribe un nombre.').max(40, 'Máximo 40 caracteres.'),
  unit: metricUnitSchema,
  sortOrder: int32,
  archivedAt: nullableDatetime,
});
export type MetricType = z.infer<typeof metricTypeSchema>;

const POSITIVE = 'Ingresa un número mayor que 0.';

export const bodyMetricSchema = z.object({
  ...syncColumns,
  metricTypeId: z.uuid(),
  localDate: localDateSchema,
  value: z
    .number(POSITIVE)
    .gt(0, POSITIVE)
    .max(1000, 'Máximo 1000.')
    .refine(hasAtMostTwoDecimals, TWO_DECIMALS),
});
export type BodyMetric = z.infer<typeof bodyMetricSchema>;
