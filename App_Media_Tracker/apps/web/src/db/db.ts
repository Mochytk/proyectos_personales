import type {
  Collection,
  CollectionEntry,
  DuplicateDismissal,
  Item,
  List,
  ListEntry,
  Settings,
} from '@media-tracker/shared';
import { Dexie, type EntityTable, type Table } from 'dexie';

export const DB_NAME = 'media-tracker';

// Tables that sync with the server (ADR 0006), by their Dexie name.
export interface SyncedRows {
  items: Item;
  lists: List;
  list_entries: ListEntry;
  collections: Collection;
  collection_entries: CollectionEntry;
  duplicate_dismissals: DuplicateDismissal;
  settings: Settings;
}
export type SyncedTable = keyof SyncedRows;

// A row waiting to be pushed. One entry per row, however many times it was edited.
export interface OutboxEntry {
  table: SyncedTable;
  id: string;
  queuedAt: number;
}

export class MediaDb extends Dexie {
  items!: EntityTable<Item, 'id'>;
  lists!: EntityTable<List, 'id'>;
  list_entries!: EntityTable<ListEntry, 'id'>;
  collections!: EntityTable<Collection, 'id'>;
  collection_entries!: EntityTable<CollectionEntry, 'id'>;
  duplicate_dismissals!: EntityTable<DuplicateDismissal, 'id'>;
  settings!: EntityTable<Settings, 'id'>;
  outbox!: Table<OutboxEntry, [SyncedTable, string]>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      // Indexes from ADR 0002: Disfrutando, duplicates (ADR 0008) and the planner.
      items:
        'id, type, status, updatedAt, [status+updatedAt], dueDate, normalizedTitle, *externalKeys',
      lists: 'id',
      list_entries: 'id, listId, itemId',
      collections: 'id, normalizedName, *externalKeys',
      collection_entries: 'id, collectionId, childId',
      duplicate_dismissals: 'id',
      settings: 'id',
      outbox: '[table+id], queuedAt',
    });
  }
}

// IndexedDB can be missing or refuse to open (private mode, storage blocked, disk full).
export class StorageUnavailableError extends Error {
  constructor(options?: ErrorOptions) {
    super('Local storage is unavailable', options);
    this.name = 'StorageUnavailableError';
  }
}

export async function openDb(name = DB_NAME): Promise<MediaDb> {
  if (typeof globalThis.indexedDB === 'undefined') throw new StorageUnavailableError();
  const db = new MediaDb(name);
  try {
    await db.open();
  } catch (error) {
    throw new StorageUnavailableError({ cause: error });
  }
  return db;
}
