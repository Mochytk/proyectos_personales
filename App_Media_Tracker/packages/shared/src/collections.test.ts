import { describe, expect, it } from 'vitest';
import { flattenCollection, positionOf, sagaTotal, validateTree } from './collections';
import type { Collection, CollectionEntry } from './schema';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const col = (n: number, over: Partial<Collection> = {}): Collection => ({
  id: id(n),
  name: `c${String(n)}`,
  normalizedName: `c${String(n)}`,
  kind: 'book',
  externalKeys: [],
  createdAt: 1,
  updatedAt: 1,
  ...over,
});
const entry = (
  parent: number,
  child: number,
  childKind: 'item' | 'collection',
  position?: number,
  over: Partial<CollectionEntry> = {},
): CollectionEntry => ({
  id: id(1000 + parent * 100 + child),
  collectionId: id(parent),
  childKind,
  childId: id(child),
  createdAt: 1,
  updatedAt: 1,
  ...(position === undefined ? {} : { position }),
  ...over,
});

// Red Rising Saga (1) = Trilogy (2) at 1, Iron Gold Tetralogy (3) at 2, Iron Gold also direct at 4.
const RED_RISING = 11;
const GOLDEN_SON = 12;
const MORNING_STAR = 13;
const IRON_GOLD = 14;
const DARK_AGE = 15;
const LIGHT_BRINGER = 16;
const RED_GOD = 17;
const collections = [col(1, { plannedCount: undefined }), col(2), col(3)];
const entries = [
  entry(1, 2, 'collection', 1),
  entry(1, 3, 'collection', 2),
  entry(1, IRON_GOLD, 'item', 4),
  entry(2, RED_RISING, 'item', 1),
  entry(2, GOLDEN_SON, 'item', 2),
  entry(2, MORNING_STAR, 'item', 3),
  entry(3, IRON_GOLD, 'item', 1),
  entry(3, DARK_AGE, 'item', 2),
  entry(3, LIGHT_BRINGER, 'item', 3),
  entry(3, RED_GOD, 'item', 4),
];

describe('flattenCollection', () => {
  const flat = flattenCollection(id(1), collections, entries);

  it('expands sub-collections in place and counts each item once', () => {
    expect(flat).toEqual(
      [RED_RISING, GOLDEN_SON, MORNING_STAR, IRON_GOLD, DARK_AGE, LIGHT_BRINGER, RED_GOD].map(id),
    );
  });

  it('gives Dark Age position 5 of 7', () => {
    expect(positionOf(id(DARK_AGE), flat)).toBe(5);
    expect(sagaTotal(col(1), flat)).toBe(7);
    expect(positionOf(id(99), flat)).toBeUndefined();
  });

  it('uses plannedCount for the total when set', () => {
    expect(sagaTotal(col(1, { plannedCount: 9 }), flat)).toBe(9);
  });

  it('puts the sub-collection first on equal position, and unpositioned entries last', () => {
    const tied = [
      entry(1, 20, 'item', 1),
      entry(1, 2, 'collection', 1),
      entry(1, 21, 'item'),
      entry(2, 22, 'item', 1),
    ];
    expect(flattenCollection(id(1), collections, tied)).toEqual([id(22), id(20), id(21)]);
  });

  it('lists a shared item in each saga it belongs to', () => {
    const mort = [entry(1, 30, 'item', 1), entry(2, 30, 'item', 4)];
    expect(flattenCollection(id(1), collections, mort)).toEqual([id(30)]);
    expect(positionOf(id(30), flattenCollection(id(2), collections, mort))).toBe(1);
  });

  it('ignores deleted entries and survives a cycle', () => {
    const deleted = [entry(1, 30, 'item', 1, { deletedAt: 5 }), entry(1, 31, 'item', 2)];
    expect(flattenCollection(id(1), collections, deleted)).toEqual([id(31)]);
    const loop = [
      entry(1, 2, 'collection', 1),
      entry(2, 1, 'collection', 1),
      entry(2, 40, 'item', 2),
    ];
    expect(flattenCollection(id(1), collections, loop)).toEqual([id(40)]);
  });
});

describe('validateTree', () => {
  it('accepts the Red Rising tree', () => {
    expect(validateTree(collections, entries)).toEqual([]);
  });

  it('rejects a cycle', () => {
    const loop = [
      entry(1, 2, 'collection', 1),
      entry(2, 3, 'collection', 1),
      entry(3, 1, 'collection', 1),
    ];
    expect(validateTree(collections, loop).map((e) => e.code)).toContain('cycle');
    const self = [entry(1, 1, 'collection', 1)];
    expect(validateTree(collections, self).map((e) => e.code)).toContain('cycle');
  });

  it('rejects a depth greater than 4 and accepts exactly 4', () => {
    const five = [1, 2, 3, 4, 5].map((n) => col(n));
    const chain = (to: number) =>
      Array.from({ length: to - 1 }, (_, i) => entry(i + 1, i + 2, 'collection', 1));
    expect(validateTree(five, chain(4))).toEqual([]);
    expect(validateTree(five, chain(5)).map((e) => e.code)).toContain('depth');
  });

  it('rejects the same child twice in one collection', () => {
    const dup = [entry(1, 30, 'item', 1), entry(1, 30, 'item', 2, { id: id(9999) })];
    expect(validateTree(collections, dup)).toEqual([
      { code: 'duplicate_child', collectionId: id(1) },
    ]);
  });
});
