import { describe, expect, it } from 'vitest';
import v5 from '../../test/fixtures/backups/v5.json';
import syncV1 from '../../test/fixtures/sync/v1.json';
import { collectionEntryId, legacyItemId, legacyListId, legacySagaId, listEntryId } from '../ids';
import { flattenCollection } from '../collections';
import { convertLegacy } from './legacy';
import { parseLegacyBackup } from './legacyBackup';
import { parseLegacySync } from './legacySync';
import type { LegacyItem } from './legacyBackup';

const NOW = 1_800_000_000_000;
const UUID = '0b6f2a0e-5c3d-4f55-9d0e-2f7a1c9b8a11';

const legacyItem = (over: Partial<LegacyItem> = {}): LegacyItem => ({
  id: 'it-1',
  title: 'Película inventada',
  type: 'movie',
  status: 'unstarted',
  progress: 0,
  tags: [],
  createdAt: 100,
  updatedAt: 200,
  ...over,
});
const convert = (items: LegacyItem[], lists: Parameters<typeof convertLegacy>[0]['lists'] = []) =>
  convertLegacy({ items, lists }, NOW);

describe('convertLegacy', () => {
  it('converts the same file twice into exactly the same rows', async () => {
    const legacy = parseLegacyBackup(JSON.stringify(v5));
    expect(await convertLegacy(legacy, NOW)).toEqual(await convertLegacy(legacy, NOW));
  });

  it('gives deterministic ids and keeps ids that are already UUIDs', async () => {
    const { data } = await convert([legacyItem(), legacyItem({ id: UUID, title: 'Otra' })]);
    expect(data.items.map((i) => i.id)).toEqual([await legacyItemId('it-1'), UUID]);
  });

  it('moves the fields the new model renames, derives or adds', async () => {
    const { data } = await convert([
      legacyItem({
        title: 'El Faro de Vidrio',
        subtitle: '2012',
        externalId: 'tmdb:movie:1',
        progress: 1.7,
        rating: 4.5,
        status: 'completed',
        completedAt: undefined,
        tags: ['a'],
      }),
    ]);
    expect(data.items[0]).toMatchObject({
      normalizedTitle: 'faro de vidrio',
      year: 2012,
      externalKeys: ['tmdb:movie:1'],
      progress: 1,
      completedAt: 200,
    });
    expect(data.items[0]).not.toHaveProperty('rating');
    expect(data.items[0]).not.toHaveProperty('externalId');
  });

  it('keeps only https posters', async () => {
    const { data } = await convert([
      legacyItem({ posterUrl: 'javascript:alert(1)' }),
      legacyItem({ id: 'b', posterUrl: 'https://image.tmdb.org/p.jpg' }),
    ]);
    expect(data.items.map((i) => i.posterUrl)).toEqual([undefined, 'https://image.tmdb.org/p.jpg']);
  });

  it('cleans seasons before validating', async () => {
    const { data, issues } = await convert([legacyItem({ seasons: [10, 0, -2, 1.5, 8] })]);
    expect(issues).toEqual([]);
    expect(data.items[0]?.seasons).toEqual([10, 8]);
  });

  it('turns listId into list entries and drops references to missing lists', async () => {
    const { data } = await convert(
      [legacyItem({ listId: 'list-1' }), legacyItem({ id: 'b', listId: 'gone' })],
      [{ id: 'list-1', name: 'Pendientes', isPinned: false, type: 'todo', updatedAt: 50 }],
    );
    const itemId = await legacyItemId('it-1');
    const listId = await legacyListId('list-1');
    expect(data.listEntries).toEqual([
      expect.objectContaining({ id: await listEntryId(listId, itemId), listId, itemId }),
    ]);
    expect(data.lists[0]).toMatchObject({ id: listId, createdAt: 50, updatedAt: 50 });
  });

  it('stamps lists with no date with the import time', async () => {
    const { data } = await convert(
      [],
      [{ id: 'l', name: 'Sin fecha', isPinned: false, type: 'collection' }],
    );
    expect(data.lists[0]).toMatchObject({ createdAt: NOW, updatedAt: NOW });
  });

  it('turns sagas into one collection per name, with ordered entries', async () => {
    const { data } = await convert([
      legacyItem({ id: 'b2', title: 'Dos', type: 'book', saga: { name: 'El Faro', number: 2 } }),
      legacyItem({ id: 'b1', title: 'Uno', type: 'book', saga: { name: ' el  FARO ', number: 1 } }),
      legacyItem({
        id: 'b3',
        title: 'Medio',
        type: 'book',
        saga: { name: 'El Faro', number: 1.5 },
      }),
    ]);
    const sagaId = await legacySagaId('El Faro');
    expect(data.collections).toHaveLength(1);
    expect(data.collections[0]).toMatchObject({
      id: sagaId,
      name: 'El Faro',
      kind: 'book',
      createdAt: 100,
      updatedAt: 200,
    });
    expect(data.collectionEntries[0]?.id).toBe(
      await collectionEntryId(sagaId, await legacyItemId('b2')),
    );
    const order = flattenCollection(sagaId, data.collections, data.collectionEntries);
    expect(order).toEqual([
      await legacyItemId('b1'),
      await legacyItemId('b3'),
      await legacyItemId('b2'),
    ]);
  });

  it('gives the same saga the same id in two different files', async () => {
    const a = await convert([legacyItem({ type: 'book', saga: { name: 'Saga X', number: 1 } })]);
    const b = await convert([legacyItem({ id: 'other', type: 'book', saga: { name: 'saga x' } })]);
    expect(a.data.collections[0]?.id).toBe(b.data.collections[0]?.id);
  });

  it('reports rows that do not validate instead of throwing, and drops what hangs from them', async () => {
    const { data, issues } = await convert(
      [
        legacyItem({ title: 'x'.repeat(301), type: 'book', saga: { name: 'S' }, listId: 'l' }),
        legacyItem({ id: 'ok', title: '' }),
        legacyItem({ id: 'fine' }),
      ],
      [{ id: 'l', name: 'L', isPinned: false, type: 'todo' }],
    );
    expect(data.items.map((i) => i.title)).toEqual(['Película inventada']);
    expect(data.listEntries).toEqual([]);
    expect(data.collections).toEqual([]);
    expect(issues).toEqual([
      expect.objectContaining({ table: 'items', index: 0 }),
      expect.objectContaining({ table: 'items', index: 1 }),
    ]);
    expect(JSON.stringify(issues)).not.toContain('xxxx');
  });

  it('keeps the newest of two legacy items that map to the same id', async () => {
    const { data } = await convert([
      legacyItem({ title: 'vieja', updatedAt: 1 }),
      legacyItem({ title: 'nueva', updatedAt: 9 }),
    ]);
    expect(data.items.map((i) => i.title)).toEqual(['nueva']);
  });

  it('converts the settings and never carries API keys', async () => {
    const legacy = parseLegacyBackup(
      JSON.stringify({
        ...v5,
        data: {
          ...v5.data,
          settings: { showPlanner: false, pileLayoutStyle: 'bogus', tmdbApiKey: 'S' },
        },
      }),
    );
    const { data } = await convertLegacy(legacy, NOW);
    expect(data.settings).toMatchObject({ showPlanner: false, style: 'rotate', createdAt: NOW });
    expect(data.settings).not.toHaveProperty('pileLayoutStyle');
    expect(JSON.stringify(data.settings)).not.toContain('tmdb');
  });

  it('converts every legacy fixture without losing rows', async () => {
    const legacy = parseLegacyBackup(JSON.stringify(v5));
    const { data, issues } = await convertLegacy(legacy, NOW);
    expect(issues).toEqual([]);
    expect(data.items).toHaveLength(legacy.items.length);
    expect(data.lists).toHaveLength(legacy.lists.length);
  });
});

describe('convertLegacy with a sync file', () => {
  it('applies the tombstones with the rule of store/sync.ts', async () => {
    const { data } = await convertLegacy(parseLegacySync(JSON.stringify(syncV1)), NOW);
    const byTitle = Object.fromEntries(data.items.map((i) => [i.title, i]));
    // deleted after its last change: stays deleted, and the deletion wins a newest-wins comparison
    expect(byTitle['Borrada a propósito']).toMatchObject({
      deletedAt: 1_791_817_900_000,
      updatedAt: 1_791_817_900_000,
    });
    // changed after the deletion: survives
    expect(byTitle['Editada después de borrarla']).not.toHaveProperty('deletedAt');
    expect(byTitle['La nave de papel']).not.toHaveProperty('deletedAt');
    // a tombstone with no row has nothing to convert
    expect(data.items).toHaveLength(4);
  });

  it('does not list items in a deleted list', async () => {
    const { data } = await convertLegacy(
      {
        items: [legacyItem({ listId: 'l' })],
        lists: [{ id: 'l', name: 'L', isPinned: false, type: 'todo', updatedAt: 5 }],
        deleted: { items: new Map(), lists: new Map([['l', 10]]) },
      },
      NOW,
    );
    expect(data.lists[0]?.deletedAt).toBe(10);
    expect(data.listEntries).toEqual([]);
  });
});
