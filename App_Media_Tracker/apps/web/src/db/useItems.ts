import type { Collection, CollectionEntry, Item } from '@media-tracker/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { useDb } from './DatabaseProvider';
import { repos } from './repo';

// Live rows of the library; undefined until the first read.
export function useItems(): Item[] | undefined {
  const db = useDb();
  return useLiveQuery(() => repos(db).items.all(), [db]);
}

// Live sagas (collections and their entries), for the stats of finished sagas.
export function useSagas(): { collections: Collection[]; entries: CollectionEntry[] } | undefined {
  const db = useDb();
  return useLiveQuery(async () => {
    const r = repos(db);
    return { collections: await r.collections.all(), entries: await r.collectionEntries.all() };
  }, [db]);
}
