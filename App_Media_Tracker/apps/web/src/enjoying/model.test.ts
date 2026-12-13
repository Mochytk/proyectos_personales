import { Collection, CollectionEntry, Item } from '@media-tracker/shared';
import { describe, expect, it } from 'vitest';
import { buildEnjoying } from './model';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const item = (n: number, status: Item['status'], updatedAt = n) =>
  Item.parse({
    id: id(n),
    createdAt: 0,
    updatedAt,
    title: `Libro ${String(n)}`,
    normalizedTitle: `libro ${String(n)}`,
    type: 'book',
    status,
    progress: 0,
  });
const saga = (n: number, plannedCount?: number) =>
  Collection.parse({
    id: id(n),
    createdAt: n,
    updatedAt: 0,
    name: `Saga ${String(n)}`,
    normalizedName: `saga ${String(n)}`,
    kind: 'book',
    ...(plannedCount && { plannedCount }),
  });
const entry = (
  n: number,
  collectionId: string,
  kind: 'item' | 'collection',
  childId: string,
  position: number,
) =>
  CollectionEntry.parse({
    id: id(n),
    createdAt: 0,
    updatedAt: 0,
    collectionId,
    childKind: kind,
    childId,
    position,
  });

describe('buildEnjoying', () => {
  it('puts the saga card on the root, with book N of M and the next unfinished work', () => {
    // Root 100 holds sub-saga 101 (books 1-2) and book 3; book 2 is also a direct child.
    const items = [item(1, 'completed'), item(2, 'in_progress'), item(3, 'unstarted')];
    const entries = [
      entry(200, id(100), 'collection', id(101), 1),
      entry(201, id(100), 'item', id(3), 2),
      entry(202, id(101), 'item', id(1), 1),
      entry(203, id(101), 'item', id(2), 2),
      entry(204, id(100), 'item', id(2), 3),
    ];
    const { sagas, singles } = buildEnjoying(items, [saga(100, 7), saga(101)], entries);
    expect(singles).toEqual([]);
    expect(sagas).toHaveLength(1);
    expect(sagas[0]).toMatchObject({ position: 2, total: 7 });
    expect(sagas[0]?.root.id).toBe(id(100));
    expect(sagas[0]?.current.id).toBe(id(2));
    expect(sagas[0]?.next?.id).toBe(id(3));
  });

  it('counts the total from the works you have when no plannedCount, and skips deleted items', () => {
    const gone = { ...item(3, 'in_progress'), deletedAt: 5 };
    const items = [item(1, 'in_progress'), item(2, 'unstarted'), gone];
    const entries = [1, 2, 3].map((n) => entry(200 + n, id(100), 'item', id(n), n));
    const { sagas } = buildEnjoying(items, [saga(100)], entries);
    expect(sagas[0]).toMatchObject({ position: 1, total: 2 });
  });

  it('keeps other in-progress items of a saga and unrelated ones as singles, newest first', () => {
    const items = [
      item(1, 'in_progress'),
      item(2, 'in_progress'),
      item(3, 'in_progress', 50),
      item(4, 'in_progress', 90),
    ];
    const entries = [1, 2].map((n) => entry(200 + n, id(100), 'item', id(n), n));
    const { sagas, singles } = buildEnjoying(items, [saga(100)], entries);
    expect(sagas[0]?.current.id).toBe(id(1));
    expect(singles.map((i) => i.id)).toEqual([id(4), id(3), id(2)]);
  });
});
