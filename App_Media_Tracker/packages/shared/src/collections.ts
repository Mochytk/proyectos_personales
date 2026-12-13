import type { Collection, CollectionEntry } from './schema';

export const MAX_DEPTH = 4;

const live = (entries: CollectionEntry[]) => entries.filter((e) => e.deletedAt === undefined);

/** Live entries by parent collection, each list in reading order. */
export const childrenOf = (entries: CollectionEntry[]) => {
  const byParent = new Map<string, CollectionEntry[]>();
  for (const e of live(entries))
    byParent.set(e.collectionId, [...(byParent.get(e.collectionId) ?? []), e]);
  // Array.sort is stable: equal position and kind keep their input order.
  for (const list of byParent.values()) {
    list.sort(
      (a, b) =>
        (a.position ?? Infinity) - (b.position ?? Infinity) ||
        Number(b.childKind === 'collection') - Number(a.childKind === 'collection'),
    );
  }
  return byParent;
};

/**
 * Full reading order of a saga (ADR 0007): children by position, sub-collections expanded in
 * place (first on equal position), each item counted once, at its first encounter.
 */
export function flattenCollection(
  rootId: string,
  collections: Collection[],
  entries: CollectionEntry[],
): string[] {
  const known = new Set(collections.filter((c) => c.deletedAt === undefined).map((c) => c.id));
  const byParent = childrenOf(entries);
  const flat: string[] = [];
  const seen = new Set<string>();
  const walk = (id: string, path: Set<string>) => {
    for (const e of byParent.get(id) ?? []) {
      if (e.childKind === 'item') {
        if (!seen.has(e.childId)) {
          seen.add(e.childId);
          flat.push(e.childId);
        }
      } else if (known.has(e.childId) && !path.has(e.childId)) {
        walk(e.childId, new Set(path).add(e.childId));
      }
    }
  };
  walk(rootId, new Set([rootId]));
  return flat;
}

/** 1-based position of an item in the flattened saga, or undefined if it is not in it. */
export function positionOf(itemId: string, flat: string[]): number | undefined {
  const index = flat.indexOf(itemId);
  return index < 0 ? undefined : index + 1;
}

/** The "of N": `plannedCount` if the saga has one, else the items you have. */
export const sagaTotal = (root: Pick<Collection, 'plannedCount'>, flat: string[]): number =>
  root.plannedCount ?? flat.length;

export interface TreeError {
  code: 'cycle' | 'depth' | 'duplicate_child';
  collectionId: string;
}

/** Checks ADR 0007's rules: no cycles, depth at most 4, no repeated child in a collection. */
export function validateTree(collections: Collection[], entries: CollectionEntry[]): TreeError[] {
  const errors = new Map<string, TreeError>();
  const report = (code: TreeError['code'], collectionId: string) =>
    errors.set(`${code}:${collectionId}`, { code, collectionId });
  const byParent = childrenOf(entries);

  for (const [parent, list] of byParent) {
    const keys = new Set<string>();
    for (const e of list) {
      const key = `${e.childKind}:${e.childId}`;
      if (keys.has(key)) report('duplicate_child', parent);
      keys.add(key);
    }
  }

  const walk = (id: string, path: string[]) => {
    for (const e of byParent.get(id) ?? []) {
      if (e.childKind !== 'collection') continue;
      if (path.includes(e.childId)) report('cycle', id);
      else if (path.length >= MAX_DEPTH) report('depth', id);
      else walk(e.childId, [...path, e.childId]);
    }
  };
  for (const c of collections) walk(c.id, [c.id]);
  return [...errors.values()];
}
