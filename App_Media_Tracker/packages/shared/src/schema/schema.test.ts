import { describe, expect, it } from 'vitest';
import {
  Collection,
  CollectionEntry,
  DuplicateDismissal,
  Item,
  List,
  ListEntry,
  MEDIA_TYPES,
  Settings,
} from './index';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const common = { id: A, createdAt: 1, updatedAt: 2 };
const item = {
  ...common,
  title: 'Dune',
  normalizedTitle: 'dune',
  type: 'book',
  status: 'unstarted',
  progress: 0,
};

describe('MEDIA_TYPES', () => {
  it('lists the 12 real types once', () => {
    expect(MEDIA_TYPES).toHaveLength(12);
    expect(new Set(MEDIA_TYPES).size).toBe(12);
    expect(MEDIA_TYPES).toContain('tv_show');
  });
});

describe('Item', () => {
  it('parses a minimal item and defaults the arrays', () => {
    expect(Item.parse(item)).toMatchObject({ title: 'Dune', tags: [], externalKeys: [] });
  });

  it('strips unknown keys', () => {
    expect(Item.parse({ ...item, listId: 'x', saga: { name: 's' } })).not.toHaveProperty('listId');
    expect(Item.parse({ ...item, saga: { name: 's' } })).not.toHaveProperty('saga');
  });

  it('does not pollute prototypes through __proto__', () => {
    const evil = JSON.parse('{"__proto__":{"polluted":true}}') as object;
    const parsed = Item.parse({ ...item, ...evil });
    expect(Object.getPrototypeOf(parsed)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect((parsed as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('enforces the limits', () => {
    expect(Item.safeParse({ ...item, title: 'x'.repeat(300) }).success).toBe(true);
    expect(Item.safeParse({ ...item, title: 'x'.repeat(301) }).success).toBe(false);
    expect(Item.safeParse({ ...item, notes: 'x'.repeat(10_001) }).success).toBe(false);
    expect(Item.safeParse({ ...item, progress: 1.1 }).success).toBe(false);
    expect(Item.safeParse({ ...item, progress: -0.1 }).success).toBe(false);
    expect(Item.safeParse({ ...item, rating: 0 }).success).toBe(false);
    expect(Item.safeParse({ ...item, rating: 6 }).success).toBe(false);
    expect(Item.safeParse({ ...item, rating: 5 }).success).toBe(true);
  });

  it('rejects unknown types and non-UUID ids', () => {
    expect(Item.safeParse({ ...item, type: 'movies' }).success).toBe(false);
    expect(Item.safeParse({ ...item, id: 'it-movie' }).success).toBe(false);
  });
});

describe('other tables', () => {
  it('List parses with smart filters', () => {
    const list = List.parse({
      ...common,
      name: 'Pile',
      isPinned: false,
      type: 'todo',
      smartFilters: { minRating: 4 },
    });
    expect(list.smartFilters).toEqual({ minRating: 4 });
  });

  it('ListEntry and CollectionEntry parse', () => {
    expect(ListEntry.parse({ ...common, listId: A, itemId: B }).itemId).toBe(B);
    expect(
      CollectionEntry.parse({
        ...common,
        collectionId: A,
        childKind: 'collection',
        childId: B,
        position: 2.5,
      }).position,
    ).toBe(2.5);
    expect(
      CollectionEntry.safeParse({ ...common, collectionId: A, childKind: 'x', childId: B }).success,
    ).toBe(false);
  });

  it('Collection accepts a media type or mixed as kind', () => {
    const base = { ...common, name: 'Dune', normalizedName: 'dune' };
    expect(Collection.parse({ ...base, kind: 'mixed', plannedCount: 7 }).plannedCount).toBe(7);
    expect(Collection.safeParse({ ...base, kind: 'saga' }).success).toBe(false);
  });

  it('DuplicateDismissal requires aId < bId', () => {
    expect(
      DuplicateDismissal.safeParse({ ...common, entityKind: 'item', aId: A, bId: B }).success,
    ).toBe(true);
    expect(
      DuplicateDismissal.safeParse({ ...common, entityKind: 'item', aId: B, bId: A }).success,
    ).toBe(false);
  });

  it('Settings defaults to rotate and drops API keys', () => {
    const settings = Settings.parse({ ...common, tmdbApiKey: 'secret' });
    expect(settings.style).toBe('rotate');
    expect(settings).not.toHaveProperty('tmdbApiKey');
  });
});
