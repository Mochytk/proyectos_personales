import { describe, expect, it } from 'vitest';
import {
  bodyMetricSchema,
  exerciseSchema,
  metricTypeSchema,
  muscleGroupSchema,
  routineExerciseSchema,
  routineSchema,
  sessionExerciseSchema,
  workoutSessionSchema,
  workoutSetSchema,
} from './gym';

const NOW = '2026-12-15T15:00:00.000Z';
const sync = {
  id: '0d6c3c2e-6b1f-4a5e-9a3e-1f2b3c4d5e6f',
  createdAt: NOW,
  updatedAt: NOW,
  deletedAt: null,
};
const OTHER_ID = '6b0b2a1e-3c4d-5e6f-8a9b-0c1d2e3f4a5b';

function set(overrides: Record<string, unknown> = {}) {
  return {
    ...sync,
    sessionExerciseId: OTHER_ID,
    position: 0,
    reps: 8,
    weightKg: 60,
    rpe: null,
    isWarmup: false,
    completedAt: null,
    ...overrides,
  };
}

function routineItem(overrides: Record<string, unknown> = {}) {
  return {
    ...sync,
    routineId: OTHER_ID,
    exerciseId: OTHER_ID,
    position: 0,
    targetSets: 3,
    targetRepsMin: 6,
    targetRepsMax: 8,
    restSeconds: 150,
    ...overrides,
  };
}

function session(overrides: Record<string, unknown> = {}) {
  return {
    ...sync,
    routineId: null,
    localDate: '2026-12-15',
    startedAt: NOW,
    endedAt: null,
    notes: null,
    ...overrides,
  };
}

describe('muscleGroupSchema', () => {
  it.each([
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
  ])('accepts %s', (group) => {
    expect(muscleGroupSchema.safeParse(group).success).toBe(true);
  });

  it('rejects a group outside the catalogue', () => {
    expect(muscleGroupSchema.safeParse('piernas').success).toBe(false);
  });
});

describe('exerciseSchema', () => {
  const exercise = {
    ...sync,
    name: 'Sentadilla con barra',
    muscleGroup: 'cuadriceps',
    equipment: 'free_weight',
    notes: null,
    archivedAt: null,
  };

  it('accepts a catalogue exercise', () => {
    expect(exerciseSchema.safeParse(exercise).success).toBe(true);
  });

  it('requires a name of 1 to 60 characters', () => {
    expect(exerciseSchema.safeParse({ ...exercise, name: '  ' }).success).toBe(false);
    expect(exerciseSchema.safeParse({ ...exercise, name: 'x'.repeat(61) }).success).toBe(false);
  });

  it('rejects unknown equipment', () => {
    expect(exerciseSchema.safeParse({ ...exercise, equipment: 'kettlebell' }).success).toBe(false);
  });
});

describe('routineSchema', () => {
  it('accepts a routine and rejects a name over 40 characters', () => {
    const routine = { ...sync, name: 'Rutina A', notes: null, sortOrder: 0, archivedAt: null };
    expect(routineSchema.safeParse(routine).success).toBe(true);
    expect(routineSchema.safeParse({ ...routine, name: 'x'.repeat(41) }).success).toBe(false);
  });
});

describe('routineExerciseSchema', () => {
  it('accepts 3 × 6–8 with 150 s of rest', () => {
    expect(routineExerciseSchema.safeParse(routineItem()).success).toBe(true);
  });

  it('rejects a minimum above the maximum, on the minimum', () => {
    const result = routineExerciseSchema.safeParse(
      routineItem({ targetRepsMin: 10, targetRepsMax: 8 }),
    );
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({
      path: ['targetRepsMin'],
      message: 'El mínimo no puede ser mayor que el máximo.',
    });
  });

  it.each([0, 11])('rejects %i target sets', (targetSets) => {
    expect(routineExerciseSchema.safeParse(routineItem({ targetSets })).success).toBe(false);
  });

  it('rejects more than 600 s of rest', () => {
    expect(routineExerciseSchema.safeParse(routineItem({ restSeconds: 601 })).success).toBe(false);
  });
});

describe('workoutSessionSchema', () => {
  it('accepts an empty session in progress', () => {
    expect(workoutSessionSchema.safeParse(session()).success).toBe(true);
  });

  it('rejects an end before the start', () => {
    const result = workoutSessionSchema.safeParse(session({ endedAt: '2026-12-15T14:59:59.000Z' }));
    expect(result.success).toBe(false);
  });
});

describe('sessionExerciseSchema', () => {
  it('accepts an exercise of a session', () => {
    const item = { ...sync, sessionId: OTHER_ID, exerciseId: OTHER_ID, position: 2, notes: null };
    expect(sessionExerciseSchema.safeParse(item).success).toBe(true);
  });
});

describe('workoutSetSchema', () => {
  it.each([0, 22.5, 22.55, 1000])('accepts %f kg', (weightKg) => {
    expect(workoutSetSchema.safeParse(set({ weightKg })).success).toBe(true);
  });

  it.each([22.555, -1, 1000.01])('rejects %f kg', (weightKg) => {
    expect(workoutSetSchema.safeParse(set({ weightKg })).success).toBe(false);
  });

  it.each([7.5, 1, 10, null])('accepts an RPE of %s', (rpe) => {
    expect(workoutSetSchema.safeParse(set({ rpe })).success).toBe(true);
  });

  it.each([7.3, 0.5, 10.5])('rejects an RPE of %f', (rpe) => {
    expect(workoutSetSchema.safeParse(set({ rpe })).success).toBe(false);
  });

  it('accepts 0 to 100 reps and rejects 101 or a fraction', () => {
    expect(workoutSetSchema.safeParse(set({ reps: 0 })).success).toBe(true);
    expect(workoutSetSchema.safeParse(set({ reps: 100 })).success).toBe(true);
    expect(workoutSetSchema.safeParse(set({ reps: 101 })).success).toBe(false);
    expect(workoutSetSchema.safeParse(set({ reps: 7.5 })).success).toBe(false);
  });
});

describe('metricTypeSchema', () => {
  const type = {
    ...sync,
    key: 'arm_left',
    name: 'Brazo izquierdo',
    unit: 'cm',
    sortOrder: 5,
    archivedAt: null,
  };

  it('accepts kg and cm', () => {
    expect(metricTypeSchema.safeParse(type).success).toBe(true);
    expect(metricTypeSchema.safeParse({ ...type, unit: 'kg' }).success).toBe(true);
    expect(metricTypeSchema.safeParse({ ...type, unit: 'lb' }).success).toBe(false);
  });

  it('only accepts lowercase keys with digits and underscores', () => {
    expect(metricTypeSchema.safeParse({ ...type, key: 'Arm-Left' }).success).toBe(false);
    expect(metricTypeSchema.safeParse({ ...type, key: '' }).success).toBe(false);
  });
});

describe('bodyMetricSchema', () => {
  const metric = { ...sync, metricTypeId: OTHER_ID, localDate: '2026-12-15', value: 78.4 };

  it('accepts a measurement with up to two decimals', () => {
    expect(bodyMetricSchema.safeParse(metric).success).toBe(true);
    expect(bodyMetricSchema.safeParse({ ...metric, value: 78.456 }).success).toBe(false);
  });

  it('rejects 0, with a message for the form', () => {
    const result = bodyMetricSchema.safeParse({ ...metric, value: 0 });
    expect(result.error?.issues[0]?.message).toBe('Ingresa un número mayor que 0.');
  });
});
