import type { Dataset } from '@media-tracker/shared';
import type { MediaDb } from './db';

// Every table of the local database as a Dataset, read in one transaction. A backup leaves out
// deleted rows (importing it would bring them back); an import plan needs them, to revive them.
export function readDataset(db: MediaDb, { deleted }: { deleted: boolean }): Promise<Dataset> {
  const keep = <R extends { deletedAt?: number | undefined }>(rows: R[]) =>
    deleted ? rows : rows.filter((row) => row.deletedAt === undefined);
  return db.transaction('r', db.tables, async () => {
    const [settings] = await db.settings.toArray();
    return {
      items: keep(await db.items.toArray()),
      lists: keep(await db.lists.toArray()),
      listEntries: keep(await db.list_entries.toArray()),
      collections: keep(await db.collections.toArray()),
      collectionEntries: keep(await db.collection_entries.toArray()),
      duplicateDismissals: keep(await db.duplicate_dismissals.toArray()),
      ...(settings && { settings }),
    };
  });
}
