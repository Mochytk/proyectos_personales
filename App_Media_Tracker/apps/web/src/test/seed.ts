import type { Item } from '@media-tracker/shared';
import type { MediaDb } from '../db/db';
import { repos } from '../db/repo';

// A synthetic item saved through the repos; override only what the test cares about.
export const seedItem = (db: MediaDb, title: string, over: Partial<Item> = {}) =>
  repos(db).items.create({
    title,
    type: 'movie',
    status: 'unstarted',
    progress: 0,
    tags: [],
    externalKeys: [],
    ...over,
  });

// A synthetic item; `fields` overrides the defaults.
export function addItem(db: MediaDb, fields: Partial<Omit<Item, 'id'>> = {}): Promise<Item> {
  return repos(db).items.create({
    title: 'Libro de prueba',
    type: 'book',
    status: 'unstarted',
    progress: 0,
    tags: [],
    externalKeys: [],
    ...fields,
  });
}

// A saga with these items in order (positions 1, 2, ...).
export async function addSaga(db: MediaDb, name: string, items: Item[], plannedCount?: number) {
  const r = repos(db);
  const saga = await r.collections.create({
    name,
    kind: 'book',
    externalKeys: [],
    ...(plannedCount && { plannedCount }),
  });
  for (const [i, item] of items.entries())
    await r.collectionEntries.link(saga.id, 'item', item.id, i + 1);
  return saga;
}
