import type { Item } from '../schema';
import { emptyDataset, type Dataset } from './types';

export interface PossibleDuplicate {
  incomingId: string;
  existingId: string;
  /** `sure`: they share an external key. `probable`: same type, title and (compatible) year. */
  level: 'sure' | 'probable';
}

/** What an import would do, shown to the person before anything is written (ADR 0006). */
export interface ImportPlan {
  add: Dataset;
  update: Dataset;
  skip: Dataset;
  possibleDuplicates: PossibleDuplicate[];
}

interface Row {
  id: string;
  updatedAt: number;
  deletedAt?: number | undefined;
}

const TABLES = [
  'items',
  'lists',
  'listEntries',
  'collections',
  'collectionEntries',
  'duplicateDismissals',
] as const;

/**
 * Newest `updatedAt` wins, like the legacy `mergeData`. Importing is an explicit restore, so a file
 * row beats a deleted local copy whatever its date (legacy `reviveTombstones`); the revived row is
 * stamped after the deletion so a later sync does not delete it again.
 */
function classify(existing: Row | undefined, incoming: Row): ['add' | 'update' | 'skip', Row] {
  if (!existing) return ['add', incoming];
  if (existing.deletedAt !== undefined && incoming.deletedAt === undefined) {
    const floor = Math.max(existing.updatedAt, existing.deletedAt);
    return ['update', { ...incoming, updatedAt: Math.max(incoming.updatedAt, floor + 1) }];
  }
  return [incoming.updatedAt > existing.updatedAt ? 'update' : 'skip', incoming];
}

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

function findDuplicates(current: Dataset, added: Item[]): PossibleDuplicate[] {
  const live = current.items.filter((i) => i.deletedAt === undefined);
  const byKey = new Map<string, Item[]>();
  const index = (key: string, item: Item) => byKey.set(key, [...(byKey.get(key) ?? []), item]);
  for (const item of live) {
    for (const k of item.externalKeys) index(`key:${k}`, item);
    index(`title:${item.type}|${item.normalizedTitle}`, item);
  }
  const dismissed = new Set(
    current.duplicateDismissals
      .filter((d) => d.deletedAt === undefined)
      .map((d) => pairKey(d.aId, d.bId)),
  );
  const found: PossibleDuplicate[] = [];
  for (const item of added) {
    if (item.deletedAt !== undefined) continue;
    const levels = new Map<string, 'sure' | 'probable'>();
    const probable = byKey.get(`title:${item.type}|${item.normalizedTitle}`) ?? [];
    for (const other of probable) {
      const sameYear =
        item.year === undefined || other.year === undefined || item.year === other.year;
      if (sameYear) levels.set(other.id, 'probable');
    }
    for (const k of item.externalKeys) {
      for (const other of byKey.get(`key:${k}`) ?? []) levels.set(other.id, 'sure');
    }
    for (const [existingId, level] of levels) {
      if (!dismissed.has(pairKey(item.id, existingId))) {
        found.push({ incomingId: item.id, existingId, level });
      }
    }
  }
  return found;
}

/** Plans an import of `incoming` into `current`. Pure; nothing the file does not mention changes. */
export function buildImportPlan(current: Dataset, incoming: Dataset): ImportPlan {
  const plan: ImportPlan = {
    add: emptyDataset(),
    update: emptyDataset(),
    skip: emptyDataset(),
    possibleDuplicates: [],
  };
  for (const table of TABLES) {
    const known = new Map<string, Row>(current[table].map((r) => [r.id, r]));
    for (const row of incoming[table]) {
      const [action, planned] = classify(known.get(row.id), row);
      // The table is the same on both sides, so the row type is too.
      (plan[action][table] as Row[]).push(planned);
    }
  }
  // Settings are a preference, not data: a backup must not flip the current ones (legacy mergeData).
  if (incoming.settings && !current.settings) plan.add.settings = incoming.settings;
  plan.possibleDuplicates = findDuplicates(current, plan.add.items);
  return plan;
}
