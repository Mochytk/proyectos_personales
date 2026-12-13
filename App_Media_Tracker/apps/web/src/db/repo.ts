import {
  Collection,
  CollectionEntry,
  collectionEntryId,
  DuplicateDismissal,
  dismissalId,
  Item,
  List,
  ListEntry,
  listEntryId,
  normalizeTitle,
  SETTINGS_ID,
  Settings,
  type MediaType,
  type Status,
} from '@media-tracker/shared';
import type { MediaDb, SyncedRows, SyncedTable } from './db';

// Every row is validated with the shared schema before it is stored, so the local database
// never holds what the server would reject.
const SCHEMAS: { [T in SyncedTable]: { parse(row: unknown): SyncedRows[T] } } = {
  items: Item,
  lists: List,
  list_entries: ListEntry,
  collections: Collection,
  collection_entries: CollectionEntry,
  duplicate_dismissals: DuplicateDismissal,
  settings: Settings,
};

// Fields derived from other fields; recomputed on every write so they cannot go stale.
const DERIVE: { [T in SyncedTable]?: (row: SyncedRows[T]) => SyncedRows[T] } = {
  items: (row) => ({ ...row, normalizedTitle: normalizeTitle(row.title) }),
  collections: (row) => ({ ...row, normalizedName: normalizeTitle(row.name) }),
};

type Row<T extends SyncedTable> = SyncedRows[T];
type Fields<T extends SyncedTable> = Omit<
  Row<T>,
  'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'normalizedTitle' | 'normalizedName'
>;
const live = <R extends { deletedAt?: number | undefined }>(rows: R[]): R[] =>
  rows.filter((row) => row.deletedAt === undefined);

// Validates and stores a row exactly as given (its updatedAt is kept) and marks it as pending in
// the outbox, in one transaction (ADR 0006). Inside a caller's transaction it joins it.
export async function putRow<T extends SyncedTable>(
  db: MediaDb,
  table: T,
  row: Row<T>,
  queuedAt = Date.now(),
): Promise<Row<T>> {
  const derive = DERIVE[table];
  const saved = SCHEMAS[table].parse(derive ? derive(row) : row);
  await db.transaction('rw', db.table(table), db.outbox, async () => {
    await db.table<Row<T>, string>(table).put(saved);
    await db.outbox.put({ table, id: saved.id, queuedAt });
  });
  return saved;
}

// Every local edit goes through here: it stamps updatedAt, then putRow.
const put = <T extends SyncedTable>(db: MediaDb, table: T, row: Row<T>, now = Date.now()) =>
  putRow(db, table, { ...row, updatedAt: now }, now);

function tableRepo<T extends SyncedTable>(db: MediaDb, table: T) {
  const rows = () => db.table<Row<T>, string>(table);
  async function find(id: string) {
    const row = await rows().get(id);
    if (!row || row.deletedAt !== undefined) throw new Error(`${table} row not found: ${id}`);
    return row;
  }
  return {
    async get(id: string): Promise<Row<T> | undefined> {
      const row = await rows().get(id);
      return row?.deletedAt === undefined ? row : undefined;
    },
    async all(): Promise<Row<T>[]> {
      return live(await rows().toArray());
    },
    async create(input: Fields<T> & { id?: string }): Promise<Row<T>> {
      const now = Date.now();
      // One timestamp, so a new row has createdAt === updatedAt.
      return put(db, table, { id: crypto.randomUUID(), ...input, createdAt: now } as Row<T>, now);
    },
    update(id: string, patch: Partial<Fields<T>>): Promise<Row<T>> {
      return db.transaction('rw', db.table(table), db.outbox, async () =>
        put(db, table, { ...(await find(id)), ...patch }),
      );
    },
    // Soft delete (ADR 0006): the row stays so the deletion can sync.
    remove(id: string): Promise<Row<T>> {
      return db.transaction('rw', db.table(table), db.outbox, async () =>
        put(db, table, { ...(await find(id)), deletedAt: Date.now() }),
      );
    },
    // Insert, or overwrite and revive the row with this deterministic id.
    async upsert(id: string, fields: Fields<T>): Promise<Row<T>> {
      return db.transaction('rw', db.table(table), db.outbox, async () => {
        const old = await rows().get(id);
        return put(db, table, {
          ...fields,
          id,
          createdAt: old?.createdAt ?? Date.now(),
        } as Row<T>);
      });
    },
    byIndex: async (index: string, key: string): Promise<Row<T>[]> =>
      live(await rows().where(index).equals(key).toArray()),
  };
}

export function repos(db: MediaDb) {
  const items = tableRepo(db, 'items');
  const listEntries = tableRepo(db, 'list_entries');
  const collectionEntries = tableRepo(db, 'collection_entries');
  const dismissals = tableRepo(db, 'duplicate_dismissals');
  const settings = tableRepo(db, 'settings');

  return {
    items: {
      ...items,
      byType: (type: MediaType) => items.byIndex('type', type),
      byStatus: (status: Status) => items.byIndex('status', status),
      byNormalizedTitle: (title: string) => items.byIndex('normalizedTitle', title),
      // Multi-entry index: matches any item that has this key among its externalKeys.
      byExternalKey: (key: string) => items.byIndex('externalKeys', key),
    },
    lists: tableRepo(db, 'lists'),
    listEntries: {
      ...listEntries,
      forList: (listId: string) => listEntries.byIndex('listId', listId),
      forItem: (itemId: string) => listEntries.byIndex('itemId', itemId),
      async link(listId: string, itemId: string, position?: number) {
        return listEntries.upsert(await listEntryId(listId, itemId), {
          listId,
          itemId,
          ...(position === undefined ? {} : { position }),
        });
      },
    },
    collections: tableRepo(db, 'collections'),
    collectionEntries: {
      ...collectionEntries,
      forCollection: (collectionId: string) =>
        collectionEntries.byIndex('collectionId', collectionId),
      forChild: (childId: string) => collectionEntries.byIndex('childId', childId),
      async link(
        collectionId: string,
        childKind: 'item' | 'collection',
        childId: string,
        position?: number,
      ) {
        return collectionEntries.upsert(await collectionEntryId(collectionId, childId), {
          collectionId,
          childKind,
          childId,
          ...(position === undefined ? {} : { position }),
        });
      },
    },
    dismissals: {
      ...dismissals,
      // The pair is stored with aId < bId, so it is the same row in either order.
      async dismiss(entityKind: 'item' | 'collection', x: string, y: string) {
        const [aId, bId] = x < y ? [x, y] : [y, x];
        return dismissals.upsert(await dismissalId(aId, bId), { entityKind, aId, bId });
      },
    },
    settings: {
      // The single row exists from the first read, before any account (ADR 0006).
      async get(): Promise<Settings> {
        return (
          (await settings.get(SETTINGS_ID)) ??
          settings.upsert(
            SETTINGS_ID,
            Settings.parse({ id: SETTINGS_ID, createdAt: 0, updatedAt: 0 }),
          )
        );
      },
      async update(patch: Partial<Fields<'settings'>>): Promise<Settings> {
        await this.get();
        return settings.update(SETTINGS_ID, patch);
      },
    },
  };
}
