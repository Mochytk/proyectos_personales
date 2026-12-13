import { CollectionEntry } from '@media-tracker/shared';
import { describe, expect, it } from 'vitest';
import { movedPositions as moved } from './order';

const entry = (n: number, position?: number, childKind: 'item' | 'collection' = 'item') =>
  CollectionEntry.parse({
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    createdAt: 0,
    updatedAt: 0,
    collectionId: '00000000-0000-4000-8000-000000000099',
    childKind,
    childId: `00000000-0000-4000-8000-${String(n + 100).padStart(12, '0')}`,
    ...(position !== undefined && { position }),
  });
const movedPositions = (...args: Parameters<typeof moved>) =>
  moved(...args).sort((a, b) => a.id.localeCompare(b.id));
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('movedPositions', () => {
  it('swaps with the neighbour', () => {
    const entries = [entry(1, 1), entry(2, 2), entry(3, 3)];
    expect(movedPositions(entries, id(2), -1)).toEqual([
      { id: id(1), position: 2 },
      { id: id(2), position: 1 },
    ]);
    expect(movedPositions(entries, id(2), 1)).toEqual([
      { id: id(2), position: 3 },
      { id: id(3), position: 2 },
    ]);
  });
  it('does nothing at the ends', () => {
    const entries = [entry(1, 1), entry(2, 2)];
    expect(movedPositions(entries, id(1), -1)).toEqual([]);
    expect(movedPositions(entries, id(2), 1)).toEqual([]);
  });
  it('settles decimals, ties and missing positions into 1..n', () => {
    const entries = [entry(1, 2.5), entry(2, 1), entry(3), entry(4, 2.5, 'collection')];
    // Order: 2 (1), 4 (2.5, sub-saga first), 1 (2.5), 3 (none). Move 3 up.
    expect(movedPositions(entries, id(3), -1)).toEqual([
      { id: id(1), position: 4 },
      { id: id(3), position: 3 },
      { id: id(4), position: 2 },
    ]);
  });
});
