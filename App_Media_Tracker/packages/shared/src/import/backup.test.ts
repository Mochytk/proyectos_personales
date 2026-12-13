import { describe, expect, it } from 'vitest';
import v1 from '../../test/fixtures/backups/v1.json';
import v2 from '../../test/fixtures/backups/v2.json';
import v3 from '../../test/fixtures/backups/v3.json';
import v4 from '../../test/fixtures/backups/v4.json';
import v5 from '../../test/fixtures/backups/v5.json';
import v6 from '../../test/fixtures/backups/v6.json';
import syncV1 from '../../test/fixtures/sync/v1.json';
import {
  BACKUP_FORMAT,
  BACKUP_SCHEMA_VERSION,
  exportBackup,
  importBackup,
  importSyncFile,
} from './backup';
import { buildImportPlan } from './plan';
import { emptyDataset, type Dataset } from './types';

const NOW = 1_800_000_000_000;
const frozen = [v1, v2, v3, v4, v5, v6];

describe('frozen backup fixtures', () => {
  it('has a fixture for every version up to the current one', () => {
    expect(frozen.map((f) => f.schemaVersion)).toEqual(
      Array.from({ length: BACKUP_SCHEMA_VERSION }, (_, i) => i + 1),
    );
  });

  it.each(frozen.map((f) => [f.schemaVersion, f] as const))(
    'v%i still imports, keeping every item and list',
    async (_version, raw) => {
      const { data, issues } = await importBackup(JSON.stringify(raw), NOW);
      expect(issues).toEqual([]);
      expect(data.items).toHaveLength(raw.data.items.length);
      expect(data.lists).toHaveLength(raw.data.lists.length);
    },
  );

  it('imports the frozen sync file too', async () => {
    const { data, issues } = await importSyncFile(JSON.stringify(syncV1), NOW);
    expect(issues).toEqual([]);
    expect(data.items).toHaveLength(4);
  });

  it('v6 holds every table', () => {
    for (const key of Object.keys(emptyDataset())) expect(v6.data).toHaveProperty(key);
  });
});

describe('exportBackup', () => {
  it('writes the current format and version, and round-trips every table', async () => {
    const { data } = await importBackup(JSON.stringify(v6), NOW);
    const file = JSON.parse(exportBackup(data, NOW)) as Record<string, unknown>;
    expect(file).toMatchObject({
      format: BACKUP_FORMAT,
      schemaVersion: 6,
      exportedAt: new Date(NOW).toISOString(),
    });
    const again = await importBackup(JSON.stringify(file), NOW);
    expect(again.issues).toEqual([]);
    expect(again.data).toEqual(data);
  });

  it('round-trips a converted legacy backup', async () => {
    const { data } = await importBackup(JSON.stringify(v5), NOW);
    expect((await importBackup(exportBackup(data, NOW), NOW)).data).toEqual(data);
  });

  it('never writes API keys', async () => {
    const { data } = await importBackup(
      JSON.stringify({
        ...v5,
        data: { ...v5.data, settings: { tmdbApiKey: 'SECRET', rawgApiKey: 'SECRET' } },
      }),
      NOW,
    );
    const withKey = {
      ...data,
      settings: { ...data.settings, tmdbApiKey: 'SECRET' } as Dataset['settings'],
    };
    const text = exportBackup(withKey, NOW);
    expect(text).not.toContain('SECRET');
    expect(text).not.toMatch(/api.?key/i);
  });

  it('is what the import plan treats as already there', async () => {
    const { data } = await importBackup(JSON.stringify(v6), NOW);
    const plan = buildImportPlan(data, (await importBackup(exportBackup(data, NOW), NOW)).data);
    expect(plan.add.items).toEqual([]);
    expect(plan.update.items).toEqual([]);
  });
});

describe('importBackup', () => {
  it('rejects invalid JSON, other formats and newer versions', async () => {
    await expect(importBackup('nope', NOW)).rejects.toThrow(/JSON/);
    await expect(importBackup('{"format":"x"}', NOW)).rejects.toThrow(/respaldo de Media Tracker/);
    const newer = JSON.stringify({ format: BACKUP_FORMAT, schemaVersion: 7, data: {} });
    await expect(importBackup(newer, NOW)).rejects.toThrow(/más nueva/);
  });

  it('reports v6 rows that do not validate and keeps the rest', async () => {
    const bad = {
      ...v6,
      data: {
        ...v6.data,
        items: [{ ...v6.data.items[0], title: '' }, ...v6.data.items.slice(1)],
        settings: { showEnjoying: 'yes' },
      },
    };
    const { data, issues } = await importBackup(JSON.stringify(bad), NOW);
    expect(data.items).toHaveLength(v6.data.items.length - 1);
    expect(issues.map((i) => [i.table, i.index])).toEqual([
      ['items', 0],
      ['settings', 0],
    ]);
    expect(data.settings).toBeUndefined();
  });

  it('strips unknown fields of v6 rows', async () => {
    const dirty = {
      ...v6,
      data: { ...v6.data, items: v6.data.items.map((i) => ({ ...i, listId: 'x', extra: 1 })) },
    };
    const { data } = await importBackup(JSON.stringify(dirty), NOW);
    expect(data.items[0]).not.toHaveProperty('listId');
    expect(data.items[0]).not.toHaveProperty('extra');
  });

  it('applies the file limits to v6 as well', async () => {
    const rows = Array.from({ length: 50_001 }, () => 0);
    const big = JSON.stringify({ format: BACKUP_FORMAT, schemaVersion: 6, data: { items: rows } });
    await expect(importBackup(big, NOW)).rejects.toThrow(/50\.000/);
    await expect(importBackup('x'.repeat(21 * 1024 * 1024), NOW)).rejects.toThrow(/20 MB/);
  });
});
