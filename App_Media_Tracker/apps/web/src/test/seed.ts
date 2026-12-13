import type { Item } from '@media-tracker/shared';
import type { MediaDb } from '../db/db';
import { repos } from '../db/repo';

// A synthetic item saved through the repos; override only what the test cares about.
export const seedItem = (db: MediaDb, title: string, over: Partial<Item> = {}) =>
  repos(db).items.create({
    title,
    type: 'movie',
    status: 'unstarted',
    progress: 0,
    tags: [],
    externalKeys: [],
    ...over,
  });
