import { SETTINGS_ID } from '@media-tracker/shared';
import { describe, expect, it, vi } from 'vitest';
import { openTestDb } from '../test/db';
import { repos } from './repo';

const movie = {
  title: 'La Película Ñandú',
  type: 'movie',
  status: 'unstarted',
  progress: 0,
} as const;
const uuid = () => crypto.randomUUID();

async function setup() {
  const db = await openTestDb();
  return { db, r: repos(db) };
}

describe('items', () => {
  it('creates a valid row, derives normalizedTitle and queues it in the outbox', async () => {
    const { db, r } = await setup();
    const item = await r.items.create({ ...movie, tags: [], externalKeys: ['tmdb:movie:1'] });

    expect(item.normalizedTitle).toBe('pelicula nandu');
    expect(item.createdAt).toBe(item.updatedAt);
    expect(await db.items.get(item.id)).toEqual(item);
    expect(await db.outbox.toArray()).toEqual([
      { table: 'items', id: item.id, queuedAt: item.updatedAt },
    ]);
  });

  it('update stamps updatedAt, keeps createdAt and refreshes normalizedTitle', async () => {
    const { r } = await setup();
    const item = await r.items.create({ ...movie, tags: [], externalKeys: [] });
    vi.useFakeTimers({ toFake: ['Date'], now: item.updatedAt + 5000 });
    try {
      const updated = await r.items.update(item.id, {
        title: 'El Otro Título',
        status: 'completed',
      });
      expect(updated.updatedAt).toBe(item.updatedAt + 5000);
      expect(updated.createdAt).toBe(item.createdAt);
      expect(updated.normalizedTitle).toBe('otro titulo');
      expect((await r.items.get(item.id))?.status).toBe('completed');
    } finally {
      vi.useRealTimers();
    }
  });

  it('rejects invalid writes without storing or queuing anything', async () => {
    const { db, r } = await setup();
    await expect(
      r.items.create({ ...movie, title: '', tags: [], externalKeys: [] }),
    ).rejects.toThrow();
    await expect(
      r.items.create({ ...movie, progress: 2, tags: [], externalKeys: [] }),
    ).rejects.toThrow();
    const item = await r.items.create({ ...movie, tags: [], externalKeys: [] });
    await expect(r.items.update(item.id, { rating: 9 })).rejects.toThrow();
    expect((await db.items.get(item.id))?.rating).toBeUndefined();
    expect(await db.items.count()).toBe(1);
    expect(await db.outbox.count()).toBe(1);
  });

  it('soft deletes: the row stays with deletedAt, is hidden from reads and queued', async () => {
    const { db, r } = await setup();
    const item = await r.items.create({ ...movie, tags: [], externalKeys: ['tmdb:movie:1'] });
    await r.items.remove(item.id);

    expect((await db.items.get(item.id))?.deletedAt).toBeTypeOf('number');
    expect(await r.items.get(item.id)).toBeUndefined();
    expect(await r.items.all()).toEqual([]);
    expect(await r.items.byExternalKey('tmdb:movie:1')).toEqual([]);
    expect(await db.outbox.count()).toBe(1);
    await expect(r.items.update(item.id, { title: 'x' })).rejects.toThrow('not found');
  });

  it('queries by type, status, normalizedTitle and externalKey (multi-entry)', async () => {
    const { r } = await setup();
    const a = await r.items.create({
      ...movie,
      tags: [],
      externalKeys: ['tmdb:movie:603', 'wikidata:Q83495'],
    });
    const b = await r.items.create({
      title: 'Un Libro',
      type: 'book',
      status: 'in_progress',
      progress: 0.5,
      tags: [],
      externalKeys: ['openlibrary:OL1W'],
    });

    expect((await r.items.byType('book')).map((i) => i.id)).toEqual([b.id]);
    expect((await r.items.byStatus('unstarted')).map((i) => i.id)).toEqual([a.id]);
    expect((await r.items.byNormalizedTitle('libro')).map((i) => i.id)).toEqual([b.id]);
    expect((await r.items.byExternalKey('wikidata:Q83495')).map((i) => i.id)).toEqual([a.id]);
    expect(await r.items.byExternalKey('tmdb:movie:0')).toEqual([]);
  });
});

describe('lists and entries', () => {
  it('links an item to a list with a deterministic id and revives it after unlink', async () => {
    const { db, r } = await setup();
    const list = await r.lists.create({ name: 'Pendientes', isPinned: false, type: 'todo' });
    const item = await r.items.create({ ...movie, tags: [], externalKeys: [] });

    const first = await r.listEntries.link(list.id, item.id, 1);
    const again = await r.listEntries.link(list.id, item.id, 2);
    expect(again.id).toBe(first.id);
    expect(again.createdAt).toBe(first.createdAt);
    expect(await db.list_entries.count()).toBe(1);
    expect((await r.listEntries.forList(list.id)).map((e) => e.itemId)).toEqual([item.id]);
    expect((await r.listEntries.forItem(item.id)).map((e) => e.listId)).toEqual([list.id]);

    await r.listEntries.remove(first.id);
    expect(await r.listEntries.forList(list.id)).toEqual([]);
    const revived = await r.listEntries.link(list.id, item.id);
    expect(revived.deletedAt).toBeUndefined();
    expect(await r.listEntries.forList(list.id)).toHaveLength(1);
  });

  it('rejects an entry that points at a non-UUID', async () => {
    const { r } = await setup();
    await expect(r.listEntries.link('list-1', uuid())).rejects.toThrow();
  });
});

describe('collections', () => {
  it('derives normalizedName and links children by collection and by child', async () => {
    const { r } = await setup();
    const saga = await r.collections.create({
      name: 'El Imperio Final',
      kind: 'book',
      externalKeys: ['wikidata:Q1'],
    });
    expect(saga.normalizedName).toBe('imperio final');
    const child = uuid();
    const entry = await r.collectionEntries.link(saga.id, 'item', child, 1.5);

    expect((await r.collectionEntries.forCollection(saga.id)).map((e) => e.id)).toEqual([entry.id]);
    expect((await r.collectionEntries.forChild(child)).map((e) => e.id)).toEqual([entry.id]);
  });
});

describe('duplicate dismissals', () => {
  it('stores the pair ordered and is the same row in either order', async () => {
    const { db, r } = await setup();
    const [x, y] = [uuid(), uuid()];
    const one = await r.dismissals.dismiss('item', x, y);
    const two = await r.dismissals.dismiss('item', y, x);

    expect(two.id).toBe(one.id);
    expect(one.aId < one.bId).toBe(true);
    expect(await db.duplicate_dismissals.count()).toBe(1);
  });
});

describe('settings', () => {
  it('creates the defaults under SETTINGS_ID on first read and updates the same row', async () => {
    const { db, r } = await setup();
    const first = await r.settings.get();
    expect(first.id).toBe(SETTINGS_ID);
    expect(first.style).toBe('rotate');

    const updated = await r.settings.update({ style: 'estante', showLogbook: false });
    expect(updated.style).toBe('estante');
    expect((await r.settings.get()).showLogbook).toBe(false);
    expect(await db.settings.count()).toBe(1);
  });

  it('rejects an unknown style', async () => {
    const { r } = await setup();
    await expect(r.settings.update({ style: 'neon' as never })).rejects.toThrow();
  });
});

describe('transactions', () => {
  it('writes nothing, not even to the outbox, when a surrounding transaction fails', async () => {
    const { db, r } = await setup();
    await expect(
      db.transaction('rw', db.items, db.outbox, async () => {
        await r.items.create({ ...movie, tags: [], externalKeys: [] });
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await db.items.count()).toBe(0);
    expect(await db.outbox.count()).toBe(0);
  });
});
