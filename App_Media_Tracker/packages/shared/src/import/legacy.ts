import { backfillCompletedAt } from '../completion';
import {
  collectionEntryId,
  legacyItemId,
  legacyListId,
  legacySagaId,
  listEntryId,
  SETTINGS_ID,
} from '../ids';
import {
  Collection,
  CollectionEntry,
  Item,
  List,
  ListEntry,
  Settings,
  type MediaType,
} from '../schema';
import { sanitizeSeasons } from '../seasons';
import { normalizeTitle, yearFrom } from '../text';
import type { LegacyData, LegacyItem, LegacyList } from './legacyBackup';
import type { LegacyTombstones } from './legacySync';
import { emptyDataset, type Dataset, type ImportIssue, type ImportResult } from './types';

/** What the converter reads: a legacy backup (settings) or a sync file (tombstones). */
export interface LegacyInput {
  items: LegacyItem[];
  lists: LegacyList[];
  settings?: LegacyData['settings'];
  deleted?: LegacyTombstones;
}

const compact = <T extends object>(row: T): T =>
  Object.fromEntries(Object.entries(row).filter(([, v]) => v !== undefined)) as T;

/** The value if the schema accepts it, else undefined (a bad optional field must not cost the row). */
const validOr = (schema: { safeParse: (v: unknown) => { success: boolean } }, value: unknown) =>
  schema.safeParse(value).success ? value : undefined;

/** First problem of a failed parse, with its field but never the value (it may be hostile text). */
const describe = (error: { issues: readonly { path: PropertyKey[]; message: string }[] }) => {
  const [first] = error.issues;
  return first ? `${first.path.map(String).join('.') || 'row'}: ${first.message}` : 'invalid row';
};

/** The legacy rule (store/sync.ts): a record survives a deletion only if changed after it. */
const deletionOf = (
  tombstones: Map<string, number> | undefined,
  oldId: string,
  updatedAt: number | undefined,
) => {
  const at = tombstones?.get(oldId);
  return at !== undefined && (updatedAt ?? 0) <= at ? at : undefined;
};

/**
 * Converts legacy data (ADR 0006) into the new model. Pure: the same input and `now` give exactly
 * the same rows, so importing a file twice, or on two devices, never duplicates anything.
 * Rows that do not validate are reported in `issues` and left out, never thrown.
 */
export async function convertLegacy(input: LegacyInput, now: number): Promise<ImportResult> {
  const data: Dataset = emptyDataset();
  const issues: ImportIssue[] = [];
  const reject = (table: keyof Dataset, index: number, message: string) =>
    issues.push({ table, index, message });

  // Lists. The ones that survive are the only ones an item can still be listed in.
  const liveLists = new Set<string>();
  for (const [index, legacy] of input.lists.entries()) {
    const id = await legacyListId(legacy.id);
    const updatedAt = legacy.updatedAt ?? now;
    const deletedAt = deletionOf(input.deleted?.lists, legacy.id, legacy.updatedAt);
    const row = List.safeParse(
      compact({
        id,
        name: legacy.name,
        isPinned: legacy.isPinned,
        type: legacy.type,
        layoutStyle: validOr(List.shape.layoutStyle, legacy.layoutStyle),
        itemShape: validOr(List.shape.itemShape, legacy.itemShape),
        sortOrder: validOr(List.shape.sortOrder, legacy.sortOrder),
        isSmartList: legacy.isSmartList,
        smartFilters: legacy.smartFilters,
        createdAt: updatedAt,
        updatedAt: Math.max(updatedAt, deletedAt ?? 0),
        deletedAt,
      }),
    );
    if (!row.success) reject('lists', index, describe(row.error));
    else if (!data.lists.some((l) => l.id === id)) {
      data.lists.push(row.data);
      if (deletedAt === undefined) liveLists.add(legacy.id);
    }
  }

  // Items, oldest copy first so that of two legacy ids mapping to one row the newest wins.
  const accepted = new Map<string, { legacy: LegacyItem; item: Item }>();
  const items = backfillCompletedAt(input.items);
  for (const [index, legacy] of items.entries()) {
    const id = await legacyItemId(legacy.id);
    const updatedAt = legacy.updatedAt ?? legacy.createdAt ?? now;
    const deletedAt = deletionOf(input.deleted?.items, legacy.id, legacy.updatedAt);
    const row = Item.safeParse(
      compact({
        id,
        title: legacy.title,
        subtitle: legacy.subtitle,
        normalizedTitle: normalizeTitle(legacy.title),
        type: legacy.type,
        status: legacy.status,
        progress: Math.min(1, Math.max(0, legacy.progress)),
        checkpointType: legacy.checkpointType,
        currentCheckpoint: legacy.currentCheckpoint,
        totalCheckpoints: legacy.totalCheckpoints,
        seasons: sanitizeSeasons(legacy.seasons),
        nextEpisode: legacy.nextEpisode,
        rating: validOr(Item.shape.rating, legacy.rating),
        tags: legacy.tags,
        notes: legacy.notes,
        dueDate: legacy.dueDate,
        dueHasTime: legacy.dueHasTime,
        remind: legacy.remind,
        notifiedAt: legacy.notifiedAt,
        completedAt: legacy.completedAt,
        externalKeys: legacy.externalId ? [legacy.externalId] : [],
        // Only https: a poster is shown with <img src>, and anything else is not a poster.
        posterUrl: legacy.posterUrl?.startsWith('https://') ? legacy.posterUrl : undefined,
        overview: legacy.overview,
        releaseDate: validOr(Item.shape.releaseDate, legacy.releaseDate),
        year: yearFrom(legacy),
        createdAt: legacy.createdAt ?? updatedAt,
        updatedAt: Math.max(updatedAt, deletedAt ?? 0),
        deletedAt,
      }),
    );
    if (!row.success) {
      reject('items', index, describe(row.error));
      continue;
    }
    const seen = accepted.get(id);
    if (!seen || row.data.updatedAt > seen.item.updatedAt) {
      accepted.set(id, { legacy, item: row.data });
    }
  }
  data.items = [...accepted.values()].map((a) => a.item);

  // list_entries and sagas hang from the items that made it.
  const sagas = new Map<string, { name: string; items: Item[] }>();
  for (const { legacy, item } of accepted.values()) {
    const { id, createdAt, updatedAt, deletedAt } = item;
    if (legacy.listId && liveLists.has(legacy.listId)) {
      const listId = await legacyListId(legacy.listId);
      data.listEntries.push(
        ListEntry.parse(
          compact({
            id: await listEntryId(listId, id),
            listId,
            itemId: id,
            createdAt,
            updatedAt,
            deletedAt,
          }),
        ),
      );
    }
    if (legacy.saga) {
      const collectionId = await legacySagaId(legacy.saga.name);
      const group = sagas.get(collectionId) ?? { name: legacy.saga.name, items: [] };
      group.items.push(item);
      sagas.set(collectionId, group);
      data.collectionEntries.push(
        CollectionEntry.parse(
          compact({
            id: await collectionEntryId(collectionId, id),
            collectionId,
            childKind: 'item',
            childId: id,
            position: legacy.saga.number,
            createdAt,
            updatedAt,
            deletedAt,
          }),
        ),
      );
    }
  }
  for (const [id, { name, items: members }] of sagas) {
    const types = new Set<MediaType>(members.map((m) => m.type));
    const [only] = types;
    data.collections.push(
      Collection.parse({
        id,
        name,
        normalizedName: normalizeTitle(name),
        kind: types.size === 1 && only ? only : 'mixed',
        externalKeys: [],
        createdAt: Math.min(...members.map((m) => m.createdAt)),
        updatedAt: Math.max(...members.map((m) => m.updatedAt)),
      }),
    );
  }

  if (input.settings) {
    const s = input.settings;
    const known = [
      'showEnjoying',
      'showPlanner',
      'showLogbook',
      'pileLayoutStyle',
      'pileItemShape',
    ] as const;
    const picked = Object.fromEntries(
      known.flatMap((key) =>
        validOr(Settings.shape[key], s[key]) === undefined ? [] : [[key, s[key]]],
      ),
    );
    data.settings = Settings.parse({ ...picked, id: SETTINGS_ID, createdAt: now, updatedAt: now });
  }
  return { data, issues };
}
