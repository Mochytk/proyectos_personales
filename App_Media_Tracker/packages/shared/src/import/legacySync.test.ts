import { describe, expect, it } from 'vitest';
import v1 from '../../test/fixtures/sync/v1.json';
import { SYNC_FORMAT, SYNC_SCHEMA_VERSION, parseLegacySync } from './legacySync';

describe('parseLegacySync', () => {
  it('reads the frozen v1 file', () => {
    const file = parseLegacySync(JSON.stringify(v1));
    expect(file.deviceId).toBe('device-test-0001');
    expect(file.savedAt).toBe(1_791_900_000_000);
    expect(file.items.map((i) => i.id)).toEqual([
      'sync-film',
      'sync-book',
      'sync-deleted',
      'sync-revived',
    ]);
    expect(file.lists.map((l) => l.id)).toEqual(['sync-list']);
    expect(file.deleted.items.get('sync-deleted')).toBe(1_791_817_900_000);
    expect(file.deleted.lists.size).toBe(0);
  });

  it('declares the version it understands', () => {
    expect(JSON.stringify(v1)).toContain(SYNC_FORMAT);
    expect(v1.schemaVersion).toBe(SYNC_SCHEMA_VERSION);
  });

  it('rejects invalid JSON, other formats, newer versions and a missing device', () => {
    const file = (over: object) => JSON.stringify({ ...v1, ...over });
    expect(() => parseLegacySync('nope')).toThrow(/JSON/);
    expect(() => parseLegacySync('{"format":"x"}')).toThrow(/no es de la sincronización/);
    expect(() => parseLegacySync(file({ schemaVersion: 2 }))).toThrow(/versión más nueva/);
    expect(() => parseLegacySync(file({ deviceId: '' }))).toThrow(/dispositivo/);
    expect(() => parseLegacySync(file({ data: null }))).toThrow(/no es de la sincronización/);
  });

  it('drops broken records and tombstones that are not id -> time', () => {
    const file = parseLegacySync(
      JSON.stringify({
        ...v1,
        data: {
          items: [{ id: 'a', title: 'A' }, { bad: 1 }],
          lists: 'x',
          deleted: { items: { a: 1, b: 'x', '': 5, c: null }, lists: ['no'] },
        },
      }),
    );
    expect(file.items).toHaveLength(1);
    expect(file.lists).toEqual([]);
    expect([...file.deleted.items]).toEqual([['a', 1]]);
    expect(file.deleted.lists.size).toBe(0);
  });
});
