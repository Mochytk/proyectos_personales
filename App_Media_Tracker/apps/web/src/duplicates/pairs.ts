import {
  duplicateFinder,
  type DuplicateDismissal,
  type DuplicateMatch,
  type Item,
} from '@media-tracker/shared';

export interface DuplicatePair {
  a: Item;
  b: Item;
  level: DuplicateMatch['level'];
}

/** Every possible-duplicate pair in the library, each once (a.id < b.id). Deleted rows and dismissed pairs are left out. */
export function duplicatePairs(items: Item[], dismissals: DuplicateDismissal[]): DuplicatePair[] {
  const find = duplicateFinder(items, dismissals);
  const pairs: DuplicatePair[] = [];
  for (const item of items) {
    if (item.deletedAt !== undefined) continue;
    for (const { item: other, level } of find(item)) {
      // The pair also shows up from the other side; keep the one seen from the lower id.
      if (item.id < other.id) pairs.push({ a: item, b: other, level });
    }
  }
  return pairs;
}
