import { collectionEntryId, listEntryId, type Item } from '@media-tracker/shared';
import type { MediaDb } from '../db/db';
import { repos } from '../db/repo';
import { updateItem } from '../items/actions';

export type Side = 'a' | 'b';

// What you choose field by field. `keys` are the item columns that travel together: picking a
// status brings its completion date, picking a progress brings its counters and seasons.
export const MERGE_FIELDS = [
  { id: 'title', label: 'Título', keys: ['title'] },
  { id: 'subtitle', label: 'Subtítulo', keys: ['subtitle'] },
  { id: 'year', label: 'Año', keys: ['year'] },
  { id: 'status', label: 'Estado', keys: ['status', 'completedAt'] },
  {
    id: 'progress',
    label: 'Progreso',
    keys: [
      'progress',
      'checkpointType',
      'currentCheckpoint',
      'totalCheckpoints',
      'seasons',
      'nextEpisode',
    ],
  },
  { id: 'rating', label: 'Calificación', keys: ['rating'] },
  { id: 'notes', label: 'Notas', keys: ['notes'] },
] as const satisfies readonly { id: string; label: string; keys: readonly (keyof Item)[] }[];
export type MergeFieldId = (typeof MERGE_FIELDS)[number]['id'];

export interface MergeChoice {
  /** The row that stays; the other one is soft-deleted. */
  keep: Side;
  fields: Record<MergeFieldId, Side>;
  /** Tags: one side's, or both united. */
  tags: Side | 'both';
}

const isEmpty = (value: unknown) =>
  value === undefined || value === '' || (Array.isArray(value) && value.length === 0);

/** The starting choice (ADR 0008): the item with more progress stays; per field, the non-empty value, and if both have one, the more recent. */
export function defaultChoice(a: Item, b: Item): MergeChoice {
  const richer: Side =
    a.progress !== b.progress ? (a.progress > b.progress ? 'a' : 'b') : newer(a, b);
  const fields = {} as Record<MergeFieldId, Side>;
  for (const { id, keys } of MERGE_FIELDS) {
    const [first] = keys;
    const empty = { a: isEmpty(a[first]), b: isEmpty(b[first]) };
    fields[id] =
      empty.a !== empty.b
        ? empty.a
          ? 'b'
          : 'a'
        : id === 'status' || id === 'progress'
          ? richer
          : newer(a, b);
  }
  return { keep: richer, fields, tags: 'both' };
}
const newer = (a: Item, b: Item): Side => (a.updatedAt >= b.updatedAt ? 'a' : 'b');

const union = (x: string[], y: string[]) => [...new Set([...x, ...y])];

/** The columns of the kept row that change. Anything not chosen here (due date, reminders, ...) stays as the kept row has it. */
export function mergePatch(a: Item, b: Item, choice: MergeChoice): Partial<Item> {
  const from = { a, b };
  const patch: Partial<Item> = {};
  for (const { id, keys } of MERGE_FIELDS)
    for (const key of keys) Object.assign(patch, { [key]: from[choice.fields[id]][key] });
  patch.tags = (choice.tags === 'both' ? union(a.tags, b.tags) : from[choice.tags].tags).slice(
    0,
    100,
  );
  patch.externalKeys = union(a.externalKeys, b.externalKeys);
  // Art and synopsis are not asked about: the kept row keeps its own, or takes the other's if it has none.
  const kept = from[choice.keep];
  const other = from[choice.keep === 'a' ? 'b' : 'a'];
  for (const key of ['posterUrl', 'overview', 'releaseDate'] as const)
    if (kept[key] === undefined && other[key] !== undefined) patch[key] = other[key];
  return patch;
}

/**
 * Applies the merge in ONE Dexie transaction: the kept item gets the chosen values, the other
 * item's list and saga entries move to it, and the other item is soft-deleted. If anything
 * fails, nothing is written (the outbox included).
 */
export async function mergeItems(db: MediaDb, keep: Item, other: Item, patch: Partial<Item>) {
  const r = repos(db);
  // Entry ids come from a hash, which Dexie cannot wait for inside a transaction: work them out first.
  const lists = await Promise.all(
    (await r.listEntries.forItem(other.id)).map(async (entry) => ({
      entry,
      id: await listEntryId(entry.listId, keep.id),
    })),
  );
  const sagas = await Promise.all(
    (await r.collectionEntries.forChild(other.id))
      .filter((entry) => entry.childKind === 'item')
      .map(async (entry) => ({
        entry,
        id: await collectionEntryId(entry.collectionId, keep.id),
      })),
  );

  await db.transaction(
    'rw',
    db.items,
    db.list_entries,
    db.collection_entries,
    db.outbox,
    async () => {
      // If the kept item is already in that list or saga, its own entry stays and the other's is just dropped.
      for (const { entry, id } of lists) {
        const there = await db.list_entries.get(id);
        if (there?.deletedAt !== undefined || !there)
          await r.listEntries.upsert(id, {
            listId: entry.listId,
            itemId: keep.id,
            ...(entry.position !== undefined && { position: entry.position }),
          });
        await r.listEntries.remove(entry.id);
      }
      for (const { entry, id } of sagas) {
        const there = await db.collection_entries.get(id);
        if (there?.deletedAt !== undefined || !there)
          await r.collectionEntries.upsert(id, {
            collectionId: entry.collectionId,
            childKind: 'item',
            childId: keep.id,
            ...(entry.position !== undefined && { position: entry.position }),
          });
        await r.collectionEntries.remove(entry.id);
      }
      await updateItem(db, keep.id, patch);
      await r.items.remove(other.id);
    },
  );
}
