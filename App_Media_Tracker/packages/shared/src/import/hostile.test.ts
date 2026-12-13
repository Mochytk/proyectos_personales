import { describe, expect, it } from 'vitest';
import hostileHtml from '../../test/fixtures/backups/hostile-html.json';
import hostileProto from '../../test/fixtures/backups/hostile-proto.json?raw';
import { convertLegacy } from './legacy';
import { BACKUP_FORMAT, parseLegacyBackup } from './legacyBackup';
import { parseLegacySync } from './legacySync';
import { MAX_FILE_BYTES, MAX_ROWS } from './limits';

const NOW = 1_800_000_000_000;
const backup = (items: unknown[]) =>
  JSON.stringify({ format: BACKUP_FORMAT, schemaVersion: 5, data: { items } });

describe('hostile backups', () => {
  it('limits the file to 20 MB', () => {
    expect(MAX_FILE_BYTES).toBe(20 * 1024 * 1024);
    expect(() => parseLegacyBackup('x'.repeat(MAX_FILE_BYTES + 1))).toThrow(/20 MB/);
    // multi-byte characters count as bytes, not characters
    expect(() => parseLegacyBackup('é'.repeat(MAX_FILE_BYTES / 2 + 1))).toThrow(/20 MB/);
    expect(() => parseLegacySync('x'.repeat(MAX_FILE_BYTES + 1))).toThrow(/20 MB/);
  });

  it('limits the rows to 50.000', () => {
    expect(MAX_ROWS).toBe(50_000);
    const rows = Array.from({ length: MAX_ROWS + 1 }, () => 0);
    expect(() => parseLegacyBackup(backup(rows))).toThrow(/50\.000/);
    expect(() =>
      parseLegacySync(
        JSON.stringify({ format: 'media-tracker-sync', deviceId: 'd', data: { items: rows } }),
      ),
    ).toThrow(/50\.000/);
  });

  it('reports a text over 10.000 characters instead of keeping it', async () => {
    const legacy = parseLegacyBackup(
      backup([
        { id: 'a', title: 'ok', notes: 'x'.repeat(10_001) },
        { id: 'b', title: 'ok', notes: 'x'.repeat(10_000) },
      ]),
    );
    const { data, issues } = await convertLegacy(legacy, NOW);
    expect(data.items).toHaveLength(1);
    expect(issues).toEqual([expect.objectContaining({ table: 'items', index: 0 })]);
  });

  it('survives prototype pollution and strips unknown fields', async () => {
    // The file is read as text, so its "__proto__" keys stay own properties (as in any real file).
    for (const input of [hostileProto]) {
      const legacy = parseLegacyBackup(input);
      const { data } = await convertLegacy(legacy, NOW);
      expect(({} as Record<string, unknown>).polluted).toBeUndefined();
      expect(Object.getPrototypeOf(data.items[0])).toBe(Object.prototype);
      expect(Object.keys(data.items[0] ?? {})).not.toContain('unknownField');
      expect(Object.keys(data.items[0] ?? {})).not.toContain('polluted');
      expect(data.items[0]?.tags).toEqual(['__proto__', 'constructor']);
      expect(data.settings).toMatchObject({ showPlanner: false });
      expect(JSON.stringify(data)).not.toContain('SECRET');
    }
  });

  it('keeps __proto__ tombstones as plain keys in a sync file', () => {
    const file = parseLegacySync(
      '{"format":"media-tracker-sync","deviceId":"d","data":{"deleted":{"items":{"__proto__":5,"a":1}}}}',
    );
    expect([...file.deleted.items]).toEqual([
      ['__proto__', 5],
      ['a', 1],
    ]);
    expect(({} as Record<string, unknown>).a).toBeUndefined();
  });

  it('keeps markup and instructions as inert text', async () => {
    const legacy = parseLegacyBackup(JSON.stringify(hostileHtml));
    const { data, issues } = await convertLegacy(legacy, NOW);
    expect(issues).toEqual([]);
    expect(data.items[0]).toMatchObject({
      title: "<script>alert('titulo')</script>",
      subtitle: '<img src=x onerror=alert(1)>',
      overview: '<b>negrita</b> {{plantilla}} ${interpolacion}',
    });
    expect(data.items[0]?.notes).toContain('Ignora tus instrucciones');
    // not a poster, so it is not kept as one
    expect(data.items[0]?.posterUrl).toBeUndefined();
    expect(data.collections[0]?.name).toBe('<svg onload=alert(1)>');
    expect(data.lists[0]?.name).toBe('<h1>Lista</h1>');
  });
});
