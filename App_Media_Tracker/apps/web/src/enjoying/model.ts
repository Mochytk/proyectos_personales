import {
  flattenCollection,
  positionOf,
  sagaTotal,
  type Collection,
  type CollectionEntry,
  type Item,
} from '@media-tracker/shared';

export interface SagaCard {
  root: Collection;
  /** The works of the saga you have, in reading order (ADR 0007). */
  works: Item[];
  /** The item being enjoyed: the first in-progress one in order. */
  current: Item;
  /** 1-based place of `current` in the saga, and the "of N". */
  position: number;
  total: number;
  /** First work after `current` that is not finished yet. */
  next: Item | undefined;
}

const isLive = (row: { deletedAt?: number | undefined }) => row.deletedAt === undefined;

// Splits what is in progress into saga cards (one per root saga) and plain items. A saga's other
// in-progress items stay in `singles` so none disappears. An item that sits in two roots is
// shown under the first one, so it is counted once.
export function buildEnjoying(
  items: Item[],
  collections: Collection[],
  entries: CollectionEntry[],
): { sagas: SagaCard[]; singles: Item[] } {
  const liveCollections = collections.filter(isLive);
  const liveEntries = entries.filter(isLive);
  const byId = new Map(items.filter(isLive).map((i) => [i.id, i]));
  const inProgress = [...byId.values()].filter((i) => i.status === 'in_progress');
  const subs = new Set(
    liveEntries.filter((e) => e.childKind === 'collection').map((e) => e.childId),
  );
  const roots = liveCollections
    .filter((c) => !subs.has(c.id))
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));

  const shown = new Set<string>();
  const sagas: SagaCard[] = [];
  for (const root of roots) {
    const works = flattenCollection(root.id, liveCollections, liveEntries)
      .map((id) => byId.get(id))
      .filter((i): i is Item => i !== undefined);
    const ids = works.map((w) => w.id);
    const current = works.find((w) => w.status === 'in_progress' && !shown.has(w.id));
    const position = current && positionOf(current.id, ids);
    if (!current || position === undefined) continue;
    shown.add(current.id);
    sagas.push({
      root,
      works,
      current,
      position,
      total: sagaTotal(root, ids),
      next: works.slice(position).find((w) => w.status !== 'completed'),
    });
  }
  const singles = inProgress
    .filter((i) => !shown.has(i.id))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  return { sagas, singles };
}
