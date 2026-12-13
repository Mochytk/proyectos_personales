import { duplicateFinder, type DuplicateMatch } from '../duplicates';
import type { Item } from '../schema';
import { emptyDataset, type Dataset } from './types';

export interface PossibleDuplicate {
  incomingId: string;
  existingId: string;
  level: DuplicateMatch['level'];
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

function findPossibleDuplicates(current: Dataset, added: Item[]): PossibleDuplicate[] {
  const find = duplicateFinder(current.items, current.duplicateDismissals);
  return added
    .filter((item) => item.deletedAt === undefined)
    .flatMap((item) =>
      find(item).map(({ item: existing, level }) => ({
        incomingId: item.id,
        existingId: existing.id,
        level,
      })),
    );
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
  plan.possibleDuplicates = findPossibleDuplicates(current, plan.add.items);
  return plan;
}
