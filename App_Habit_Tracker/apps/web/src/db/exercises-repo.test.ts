import { describe, expect, it } from 'vitest';
import { openTestDb } from '../test/db';
import { exercisesRepo } from './exercises-repo';

const input = {
  name: 'Remo T',
  muscleGroup: 'espalda',
  equipment: 'free_weight',
  notes: null,
} as const;

describe('exercisesRepo', () => {
  it('creates an exercise with a random id and queues it for sync', async () => {
    const db = await openTestDb();
    const saved = await exercisesRepo(db).save(input);

    expect(saved).toMatchObject({ ...input, archivedAt: null, deletedAt: null });
    expect(await db.outbox.get(['exercises', saved.id])).toBeDefined();
  });

  it('updates an existing exercise', async () => {
    const db = await openTestDb();
    const repo = exercisesRepo(db);
    const saved = await repo.save(input);

    await repo.save({ ...saved, name: 'Remo en T con apoyo' });

    expect((await db.exercises.get(saved.id))?.name).toBe('Remo en T con apoyo');
  });

  it('rejects an empty name with the form message', async () => {
    const db = await openTestDb();
    await expect(exercisesRepo(db).save({ ...input, name: ' ' })).rejects.toThrow(
      'Escribe un nombre.',
    );
  });

  it('archives without deleting, and lists archived exercises last', async () => {
    const db = await openTestDb();
    const repo = exercisesRepo(db);
    const row = await repo.save(input);
    await repo.save({ ...input, name: 'Abdominales', muscleGroup: 'core' });

    await repo.archive(row.id);

    const list = await repo.list();
    expect(list.map((exercise) => exercise.name)).toEqual(['Abdominales', 'Remo T']);
    expect(list[1]?.archivedAt).not.toBeNull();
    expect(list[1]?.deletedAt).toBeNull();
  });

  it('leaves deleted exercises out of the list', async () => {
    const db = await openTestDb();
    const repo = exercisesRepo(db);
    const row = await repo.save(input);
    await db.exercises.put({ ...row, deletedAt: '2026-12-15T10:00:00.000Z' });

    expect(await repo.list()).toEqual([]);
  });
});
