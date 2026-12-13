import type { Item } from './schema';

/** A valid synthetic item for tests; override only what the test cares about. */
export const makeItem = (over: Partial<Item> = {}): Item => ({
  id: '11111111-1111-4111-8111-111111111111',
  title: 't',
  normalizedTitle: 't',
  type: 'movie',
  status: 'unstarted',
  progress: 0,
  tags: [],
  externalKeys: [],
  createdAt: 1,
  updatedAt: 1,
  ...over,
});
