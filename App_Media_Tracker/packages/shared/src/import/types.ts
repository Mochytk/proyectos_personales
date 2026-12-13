import type {
  Collection,
  CollectionEntry,
  DuplicateDismissal,
  Item,
  List,
  ListEntry,
  Settings,
} from '../schema';

/** Every synced table, in the new model. What an import reads and a v6 backup holds. */
export interface Dataset {
  items: Item[];
  lists: List[];
  listEntries: ListEntry[];
  collections: Collection[];
  collectionEntries: CollectionEntry[];
  duplicateDismissals: DuplicateDismissal[];
  settings?: Settings;
}

/** A row that was left out, and why. The message never repeats the row's text. */
export interface ImportIssue {
  table: keyof Dataset;
  /** Position of the row in the file. */
  index: number;
  message: string;
}

export interface ImportResult {
  data: Dataset;
  issues: ImportIssue[];
}

export const emptyDataset = (): Dataset => ({
  items: [],
  lists: [],
  listEntries: [],
  collections: [],
  collectionEntries: [],
  duplicateDismissals: [],
});
