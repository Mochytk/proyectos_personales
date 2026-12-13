import { describe, expect, it } from 'vitest';
import v5 from '../../test/fixtures/backups/v5.json';
import { makeItem } from '../test-utils';
import { dismissalId } from '../ids';
import { convertLegacy } from './legacy';
import { parseLegacyBackup } from './legacyBackup';
import { buildImportPlan } from './plan';
import { emptyDataset, type Dataset } from './types';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';
const data = (over: Partial<Dataset> = {}): Dataset => ({ ...emptyDataset(), ...over });
const item = (id: string, over: Parameters<typeof makeItem>[0] = {}) => makeItem({ id, ...over });

describe('buildImportPlan', () => {
  it('adds what is new, updates what is newer and skips the rest', () => {
    const plan = buildImportPlan(
      data({ items: [item(A, { updatedAt: 5 }), item(B, { updatedAt: 5 })] }),
      data({ items: [item(A, { updatedAt: 9 }), item(B, { updatedAt: 5 }), item(C)] }),
    );
    expect(plan.add.items.map((i) => i.id)).toEqual([C]);
    expect(plan.update.items.map((i) => i.id)).toEqual([A]);
    expect(plan.skip.items.map((i) => i.id)).toEqual([B]);
  });

  it('lets the current copy win when it is newer', () => {
    const plan = buildImportPlan(
      data({ items: [item(A, { title: 'mine', updatedAt: 9 })] }),
      data({ items: [item(A, { title: 'theirs', updatedAt: 1 })] }),
    );
    expect(plan.skip.items).toHaveLength(1);
    expect(plan.update.items).toHaveLength(0);
  });

  it('never plans a deletion: what is not in the file is not in the plan', () => {
    const plan = buildImportPlan(data({ items: [item(A), item(B)] }), data({ items: [item(A)] }));
    const planned = [...plan.add.items, ...plan.update.items, ...plan.skip.items];
    expect(planned.map((i) => i.id)).toEqual([A]);
  });

  it('revives what was deleted, as the legacy importData did', () => {
    const plan = buildImportPlan(
      data({ items: [item(A, { updatedAt: 50, deletedAt: 50 })] }),
      data({ items: [item(A, { title: 'back', updatedAt: 10 })] }),
    );
    const [revived] = plan.update.items;
    expect(revived).toMatchObject({ id: A, title: 'back' });
    expect(revived).not.toHaveProperty('deletedAt');
    // newer than the deletion, so a later sync does not delete it again
    expect(revived?.updatedAt).toBeGreaterThan(50);
  });

  it('lets a deletion in the file win over an older live copy', () => {
    const plan = buildImportPlan(
      data({ items: [item(A, { updatedAt: 5 })] }),
      data({ items: [item(A, { updatedAt: 9, deletedAt: 9 })] }),
    );
    expect(plan.update.items[0]?.deletedAt).toBe(9);
  });

  it('plans every table the same way', () => {
    const list = {
      id: A,
      name: 'L',
      isPinned: false,
      type: 'todo' as const,
      createdAt: 1,
      updatedAt: 1,
    };
    const plan = buildImportPlan(data(), data({ lists: [list] }));
    expect(plan.add.lists).toEqual([list]);
  });

  it('keeps the current settings and only adds them when there are none', () => {
    const settings = {
      id: A,
      createdAt: 1,
      updatedAt: 1,
      style: 'rotate' as const,
      showEnjoying: true,
      showPlanner: true,
      showLogbook: true,
    };
    expect(buildImportPlan(data(), data({ settings })).add.settings).toEqual(settings);
    const kept = buildImportPlan(
      data({ settings: { ...settings, showPlanner: false } }),
      data({ settings }),
    );
    expect(kept.add.settings).toBeUndefined();
    expect(kept.update.settings).toBeUndefined();
  });

  it('importing the same backup twice adds nothing the second time', async () => {
    const incoming = (await convertLegacy(parseLegacyBackup(JSON.stringify(v5)), 1_800_000_000_000))
      .data;
    const first = buildImportPlan(data(), incoming);
    expect(first.add.items).toHaveLength(incoming.items.length);
    const current = data({
      items: first.add.items,
      lists: first.add.lists,
      listEntries: first.add.listEntries,
      collections: first.add.collections,
      collectionEntries: first.add.collectionEntries,
    });
    const second = buildImportPlan(current, incoming);
    expect(second.add.items).toEqual([]);
    expect(second.add.listEntries).toEqual([]);
    expect(second.update.items).toEqual([]);
    expect(second.possibleDuplicates).toEqual([]);
  });
});

describe('possibleDuplicates', () => {
  const pairs = (current: Dataset['items'], incoming: Dataset['items'], dismissed: string[] = []) =>
    buildImportPlan(
      data({
        items: current,
        duplicateDismissals: dismissed.map((id) => ({
          id,
          entityKind: 'item' as const,
          aId: A,
          bId: B,
          createdAt: 1,
          updatedAt: 1,
        })),
      }),
      data({ items: incoming }),
    ).possibleDuplicates;

  it('is strong when they share an external key', () => {
    expect(
      pairs(
        [item(A, { externalKeys: ['tmdb:movie:1'], title: 'x' })],
        [item(B, { externalKeys: ['tmdb:movie:1'], title: 'y' })],
      ),
    ).toEqual([{ incomingId: B, existingId: A, level: 'strong' }]);
  });

  it('is probable with the same type and title, and the same year or a missing one', () => {
    const base = { title: 'Dune', normalizedTitle: 'dune' };
    expect(pairs([item(A, base)], [item(B, base)])).toEqual([
      { incomingId: B, existingId: A, level: 'probable' },
    ]);
    expect(pairs([item(A, { ...base, year: 2021 })], [item(B, base)])).toHaveLength(1);
    expect(
      pairs([item(A, { ...base, year: 2021 })], [item(B, { ...base, year: 2021 })]),
    ).toHaveLength(1);
  });

  it('leaves out remakes, other types and deleted items', () => {
    const base = { title: 'Dune', normalizedTitle: 'dune' };
    expect(pairs([item(A, { ...base, year: 1984 })], [item(B, { ...base, year: 2021 })])).toEqual(
      [],
    );
    expect(pairs([item(A, base)], [item(B, { ...base, type: 'book' })])).toEqual([]);
    expect(pairs([item(A, { ...base, deletedAt: 5 })], [item(B, base)])).toEqual([]);
  });

  it('does not flag an item with its own earlier copy (that is an update)', () => {
    expect(
      pairs(
        [item(A, { normalizedTitle: 'dune' })],
        [item(A, { normalizedTitle: 'dune', updatedAt: 9 })],
      ),
    ).toEqual([]);
  });

  it('skips pairs the user dismissed', async () => {
    const base = { normalizedTitle: 'dune' };
    expect(pairs([item(A, base)], [item(B, base)], [await dismissalId(A, B)])).toEqual([]);
  });
});
