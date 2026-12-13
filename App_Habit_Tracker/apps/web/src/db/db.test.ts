import { Dexie } from 'dexie';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openTestDb } from '../test/db';
import { openDb, StorageUnavailableError } from './db';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('openDb', () => {
  it('opens the database with every table', async () => {
    const db = await openTestDb();
    expect(db.tables.map((table) => table.name).sort()).toEqual([
      'anchors',
      'bodyMetrics',
      'checkIns',
      'exercises',
      'habits',
      'metricTypes',
      'outbox',
      'routineExercises',
      'routines',
      'sessionExercises',
      'syncState',
      'userSettings',
      'weeklyQuotaOverrides',
      'weeklyReviews',
      'workoutSessions',
      'workoutSets',
    ]);
  });

  it('indexes check-ins by habit and date together', async () => {
    const db = await openTestDb();
    const indexes = db.checkIns.schema.indexes.map((index) => index.name);
    expect(indexes).toContain('[habitId+localDate]');
    expect(db.outbox.schema.primKey.name).toBe('[table+id]');
  });

  it('indexes the gym tables by what the screens look up', async () => {
    const db = await openTestDb();
    const indexes = (name: string) =>
      db
        .table(name)
        .schema.indexes.map((index) => index.name)
        .sort();
    expect(indexes('sessionExercises')).toEqual(['exerciseId', 'sessionId']);
    expect(indexes('workoutSets')).toEqual(['sessionExerciseId']);
    expect(indexes('workoutSessions')).toEqual(['endedAt', 'localDate']);
    expect(indexes('bodyMetrics')).toEqual(['localDate', 'metricTypeId']);
  });

  it('upgrades a version 1 database without losing its habits', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const v1 = new Dexie(name);
    v1.version(1).stores({
      anchors: 'id, sortOrder',
      habits: 'id, anchorId, archivedAt',
      checkIns: 'id, habitId, localDate, [habitId+localDate]',
      weeklyQuotaOverrides: 'id, [habitId+weekStart]',
      weeklyReviews: 'id, weekStart',
      userSettings: 'id',
      outbox: '[table+id], queuedAt',
      syncState: 'id',
    });
    await v1.table('habits').put({ id: 'habit-1', name: 'Leer', anchorId: 'a', archivedAt: null });
    v1.close();

    const db = await openDb(name);
    try {
      expect(db.verno).toBe(2);
      expect(await db.habits.get('habit-1')).toMatchObject({ name: 'Leer' });
      expect(await db.workoutSets.count()).toBe(0);
    } finally {
      await db.delete();
    }
  });

  it('rejects with StorageUnavailableError when IndexedDB is missing', async () => {
    vi.stubGlobal('indexedDB', undefined);
    await expect(openDb(`test-${crypto.randomUUID()}`)).rejects.toBeInstanceOf(
      StorageUnavailableError,
    );
  });
});
