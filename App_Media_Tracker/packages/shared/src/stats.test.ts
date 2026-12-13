import { describe, expect, it } from 'vitest';
import type { Collection, CollectionEntry, Item } from './schema';
import { buildHighlights, computeStats, finishedAt } from './stats';
import { makeItem } from './test-utils';

let n = 0;
const uid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
const at = (y: number, m: number, d = 15) => new Date(y, m, d, 12, 0).getTime(); // m: 0-11
const done = (over: Partial<Item>): Item =>
  makeItem({
    id: uid(),
    title: `T${String(n)}`,
    status: 'completed',
    completedAt: at(2026, 5),
    ...over,
  });

const collection = (name: string, over: Partial<Collection> = {}): Collection => ({
  id: uid(),
  name,
  normalizedName: name.toLowerCase(),
  kind: 'book',
  externalKeys: [],
  createdAt: 1,
  updatedAt: 1,
  ...over,
});
const link = (
  c: Collection,
  childId: string,
  childKind: 'item' | 'collection' = 'item',
): CollectionEntry => ({
  id: uid(),
  collectionId: c.id,
  childKind,
  childId,
  createdAt: 1,
  updatedAt: 1,
});

describe('computeStats', () => {
  it('counts only finished, live items, by year', () => {
    const items = [
      done({ completedAt: at(2026, 0) }),
      done({ completedAt: at(2026, 5) }),
      done({ completedAt: at(2025, 11) }),
      done({ status: 'in_progress', completedAt: undefined }),
      done({ deletedAt: 9 }),
    ];
    expect(computeStats(items, 2026).total).toBe(2);
    expect(computeStats(items, 2025).total).toBe(1);
    expect(computeStats(items, 'all').total).toBe(3);
    expect(computeStats(items, 2026).years).toEqual([2026, 2025]);
  });

  it('falls back to the last change for items finished before completedAt existed', () => {
    const old = done({ completedAt: undefined, updatedAt: at(2024, 3) });
    expect(finishedAt(old)).toBe(at(2024, 3));
    expect(computeStats([old], 2024).total).toBe(1);
  });

  it('splits a year by month and finds the busiest one', () => {
    const items = [
      done({ completedAt: at(2026, 1) }),
      done({ completedAt: at(2026, 7) }),
      done({ completedAt: at(2026, 7, 2) }),
      done({ completedAt: at(2026, 7, 28) }),
    ];
    const stats = computeStats(items, 2026);
    expect(stats.byMonth).toHaveLength(12);
    expect(stats.byMonth[1]).toBe(1);
    expect(stats.byMonth[7]).toBe(3);
    expect(stats.busiestMonth).toBe(7);
    expect(stats.byYear).toEqual([]);
  });

  it('uses one bar per year when looking at everything', () => {
    const items = [
      done({ completedAt: at(2024, 1) }),
      done({ completedAt: at(2026, 1) }),
      done({ completedAt: at(2026, 2) }),
    ];
    const stats = computeStats(items, 'all');
    expect(stats.byYear).toEqual([
      { year: 2024, count: 1 },
      { year: 2026, count: 2 },
    ]);
    expect(stats.byMonth).toEqual([]);
    expect(stats.busiestMonth).toBeUndefined();
  });

  it('has no busiest month for an empty year', () => {
    const stats = computeStats([], 2026);
    expect(stats.total).toBe(0);
    expect(stats.busiestMonth).toBeUndefined();
    expect(stats.ratings.average).toBeUndefined();
  });

  it('ranks types by count, then name', () => {
    const items = [
      done({ type: 'book' }),
      done({ type: 'movie' }),
      done({ type: 'movie' }),
      done({ type: 'tv_show' }),
    ];
    expect(computeStats(items, 2026).byType).toEqual([
      { type: 'movie', count: 2 },
      { type: 'book', count: 1 },
      { type: 'tv_show', count: 1 },
    ]);
  });

  it('summarises ratings; no rating counts as unrated', () => {
    const items = [
      done({ rating: 5 }),
      done({ rating: 4 }),
      done({ rating: 4 }),
      done({}),
      done({}),
    ];
    const { ratings } = computeStats(items, 2026);
    expect(ratings.counts).toEqual([0, 0, 0, 2, 1]);
    expect(ratings.unrated).toBe(2);
    expect(ratings.average).toBeCloseTo(13 / 3);
  });

  it('adds up pages of books and episodes of series, only when tracked that way', () => {
    const items = [
      done({ type: 'book', checkpointType: 'pages', totalCheckpoints: 300 }),
      done({ type: 'book', checkpointType: 'pages', currentCheckpoint: 200 }),
      done({ type: 'book', checkpointType: 'chapters', totalCheckpoints: 40 }),
      done({ type: 'tv_show', checkpointType: 'episodes', totalCheckpoints: 62 }),
      done({ type: 'movie', checkpointType: 'pages', totalCheckpoints: 999 }),
    ];
    const stats = computeStats(items, 2026);
    expect(stats.pages).toBe(500);
    expect(stats.episodes).toBe(62);
  });

  it('picks the three best rated, most recent first on ties', () => {
    const items = [
      done({ title: 'A', rating: 4, completedAt: at(2026, 1) }),
      done({ title: 'B', rating: 5, completedAt: at(2026, 2) }),
      done({ title: 'C', rating: 5, completedAt: at(2026, 4) }),
      done({ title: 'D', rating: 3 }),
      done({ title: 'E' }),
    ];
    expect(computeStats(items, 2026).topRated.map((i) => i.title)).toEqual(['C', 'B', 'A']);
  });

  describe('finished sagas', () => {
    const book = (completedAt: number | undefined, status: Item['status'] = 'completed') =>
      done({ type: 'book', status, completedAt });
    const saga = (name: string, books: Item[], over: Partial<Collection> = {}) => {
      const root = collection(name, over);
      return { root, entries: books.map((b) => link(root, b.id)) };
    };

    it('lists sagas finished in the period (2+ items, all finished)', () => {
      const mist = [book(at(2026, 1)), book(at(2026, 4))];
      const dune = [book(at(2025, 1)), book(at(2025, 3))];
      const partial = [book(at(2026, 1)), book(undefined, 'in_progress')];
      const single = [book(at(2026, 1))];
      const sagas = [
        saga('Niebla', mist),
        saga('Arena', dune),
        saga('Incompleta', partial),
        saga('Sola', single),
      ];
      const data = {
        collections: sagas.map((s) => s.root),
        entries: sagas.flatMap((s) => s.entries),
      };
      const items = [...mist, ...dune, ...partial, ...single];
      expect(computeStats(items, 2026, data).finishedSagas).toEqual(['Niebla']);
      expect(computeStats(items, 2025, data).finishedSagas).toEqual(['Arena']);
      expect(computeStats(items, 'all', data).finishedSagas).toEqual(['Arena', 'Niebla']);
    });

    it('needs plannedCount items, counts a nested saga once and ignores deleted sagas', () => {
      const books = [book(at(2026, 1)), book(at(2026, 2)), book(at(2026, 3))];
      const planned = saga('Larga', books.slice(0, 2), { plannedCount: 3 });
      const parent = collection('Padre');
      const child = saga('Hijo', books.slice(0, 2));
      const gone = saga('Borrada', books.slice(0, 2), { deletedAt: 9 });
      const data = {
        collections: [planned.root, parent, child.root, gone.root],
        entries: [
          ...planned.entries,
          link(parent, child.root.id, 'collection'),
          ...child.entries,
          ...gone.entries,
        ],
      };
      expect(computeStats(books, 2026, data).finishedSagas).toEqual(['Padre']);
    });
  });
});

describe('buildHighlights', () => {
  it('says nothing when nothing was finished', () => {
    expect(buildHighlights(computeStats([], 2026))).toEqual([]);
  });

  it('builds the cards of a year, skipping those without data', () => {
    const items = [
      done({
        type: 'book',
        checkpointType: 'pages',
        totalCheckpoints: 300,
        completedAt: at(2026, 2),
      }),
      done({
        type: 'book',
        checkpointType: 'pages',
        totalCheckpoints: 1200,
        completedAt: at(2026, 2, 20),
      }),
      done({ type: 'movie', completedAt: at(2026, 7) }),
    ];
    const cards = buildHighlights(computeStats(items, 2026));
    expect(cards.map((c) => c.id)).toEqual(['total', 'favoriteType', 'busiestMonth', 'pages']);
    expect(cards[0]).toMatchObject({ value: '3', caption: 'elementos terminados' });
    expect(cards[1]).toMatchObject({
      value: 'Libros',
      caption: 'tu categoría favorita, con 2 terminados',
    });
    expect(cards[2]).toMatchObject({
      value: 'Marzo',
      caption: 'tu mes más activo, con 2 terminados',
    });
    expect(cards[3]?.value).toBe((1500).toLocaleString('es-ES'));
  });

  it('uses the singular for a single item and names the finished sagas', () => {
    const books = [
      done({ type: 'book', completedAt: at(2026, 1) }),
      done({ type: 'book', completedAt: at(2026, 1) }),
    ];
    const root = collection('Niebla');
    const data = { collections: [root], entries: books.map((b) => link(root, b.id)) };
    const cards = buildHighlights(computeStats(books, 2026, data));
    expect(cards.find((c) => c.id === 'sagas')).toMatchObject({
      value: '1',
      caption: 'saga completada',
      detail: 'Niebla',
    });
    expect(buildHighlights(computeStats([done({})], 2026))[0]?.caption).toBe('elemento terminado');
  });
});
