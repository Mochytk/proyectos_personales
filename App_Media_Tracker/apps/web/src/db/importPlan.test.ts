import {
  emptyDataset,
  type Item,
  SETTINGS_ID,
  Settings,
  type Dataset,
  type ImportPlan,
} from '@media-tracker/shared';
import { describe, expect, it } from 'vitest';
import { openTestDb } from '../test/db';
import { applyImportPlan } from './importPlan';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';
const makeItem = (over: Partial<Item>): Item => ({
  id: A,
  title: 't',
  normalizedTitle: 't',
  type: 'movie',
  status: 'unstarted',
  progress: 0,
  tags: [],
  externalKeys: [],
  createdAt: 1,
  updatedAt: 1,
  ...over,
});
const plan = (add: Partial<Dataset> = {}, update: Partial<Dataset> = {}): ImportPlan => ({
  add: { ...emptyDataset(), ...add },
  update: { ...emptyDataset(), ...update },
  skip: emptyDataset(),
  possibleDuplicates: [],
});

describe('applyImportPlan', () => {
  it('writes added and updated rows keeping their updatedAt, and queues each in the outbox', async () => {
    const db = await openTestDb();
    await db.items.put(makeItem({ id: A, title: 'old', updatedAt: 5 }));
    const settings = Settings.parse({ id: SETTINGS_ID, createdAt: 1, updatedAt: 7 });

    await applyImportPlan(
      db,
      plan(
        { items: [makeItem({ id: B, title: 'Nueva Ñoña', updatedAt: 8 })], settings },
        { items: [makeItem({ id: A, title: 'new', updatedAt: 9 })] },
      ),
    );

    expect((await db.items.get(A))?.title).toBe('new');
    expect((await db.items.get(A))?.updatedAt).toBe(9);
    expect((await db.items.get(B))?.normalizedTitle).toBe('nueva nona');
    expect(await db.settings.get(SETTINGS_ID)).toEqual(settings);
    const queued = (await db.outbox.toArray()).map((e) => `${e.table}:${e.id}`).sort();
    expect(queued).toEqual([`items:${A}`, `items:${B}`, `settings:${SETTINGS_ID}`].sort());
  });

  it('is all or nothing: one invalid row leaves no rows and no outbox entries', async () => {
    const db = await openTestDb();
    await db.items.put(makeItem({ id: A, title: 'old', updatedAt: 5 }));

    await expect(
      applyImportPlan(
        db,
        plan(
          { items: [makeItem({ id: B }), makeItem({ id: C, title: '' })] },
          { items: [makeItem({ id: A, title: 'new', updatedAt: 9 })] },
        ),
      ),
    ).rejects.toThrow();

    expect((await db.items.get(A))?.title).toBe('old');
    expect(await db.items.get(B)).toBeUndefined();
    expect(await db.outbox.count()).toBe(0);
  });
});
