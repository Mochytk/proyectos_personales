import type { CollectionEntry } from '@media-tracker/shared';

// The reading order of one saga's direct children, as flattenCollection reads it: by position
// (no position last), a sub-saga before an item on a tie, then as stored.
export function sortSiblings(siblings: CollectionEntry[]): CollectionEntry[] {
  return [...siblings].sort(
    (a, b) =>
      (a.position ?? Infinity) - (b.position ?? Infinity) ||
      Number(b.childKind === 'collection') - Number(a.childKind === 'collection'),
  );
}

// Swaps an entry with its neighbour and numbers the whole run 1..n, so ties and decimal
// positions settle into a clean order. Returns only the entries whose position changes.
export function movedPositions(
  siblings: CollectionEntry[],
  entryId: string,
  direction: -1 | 1,
): { id: string; position: number }[] {
  const order = sortSiblings(siblings);
  const from = order.findIndex((e) => e.id === entryId);
  const to = from + direction;
  const moved = order[from];
  const other = order[to];
  if (!moved || !other) return [];
  order[from] = other;
  order[to] = moved;
  return order
    .map((e, i) => ({ id: e.id, position: i + 1, old: e.position }))
    .filter((e) => e.position !== e.old)
    .map(({ id, position }) => ({ id, position }));
}
