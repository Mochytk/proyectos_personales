import type { Dataset, ImportPlan } from '@media-tracker/shared';
import type { MediaDb, SyncedTable } from './db';
import { putRow } from './repo';

// Dataset key -> Dexie table.
const TABLES = {
  items: 'items',
  lists: 'lists',
  listEntries: 'list_entries',
  collections: 'collections',
  collectionEntries: 'collection_entries',
  duplicateDismissals: 'duplicate_dismissals',
} as const satisfies Partial<Record<keyof Dataset, SyncedTable>>;

/**
 * Writes the plan's `add` and `update` rows in one transaction: all of it or none of it. Rows keep
 * the `updatedAt` the plan gave them (newest wins on later syncs), are validated like any local
 * write and are queued in the outbox.
 */
export function applyImportPlan(db: MediaDb, plan: ImportPlan): Promise<void> {
  return db.transaction('rw', db.tables, async () => {
    for (const part of [plan.add, plan.update]) {
      for (const [key, table] of Object.entries(TABLES) as [keyof typeof TABLES, SyncedTable][]) {
        for (const row of part[key]) await putRow(db, table, row as never);
      }
    }
    if (plan.add.settings) await putRow(db, 'settings', plan.add.settings);
  });
}
