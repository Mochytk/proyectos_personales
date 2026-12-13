import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import v1 from '../../test/fixtures/backups/v1.json';
import v2 from '../../test/fixtures/backups/v2.json';
import v3 from '../../test/fixtures/backups/v3.json';
import v4 from '../../test/fixtures/backups/v4.json';
import v5 from '../../test/fixtures/backups/v5.json';
import {
  BACKUP_FORMAT,
  BACKUP_MIGRATIONS,
  LEGACY_BACKUP_VERSION,
  migrateBackupData,
  parseLegacyBackup,
  sanitizeLegacyItem,
} from './legacyBackup';

const frozen = [v1, v2, v3, v4, v5];

describe('frozen legacy fixtures', () => {
  it('has a fixture for every legacy version', () => {
    expect(frozen.map((f) => f.schemaVersion)).toEqual([1, 2, 3, 4, 5]);
    expect(frozen).toHaveLength(LEGACY_BACKUP_VERSION);
  });

  it.each(frozen.map((f) => [f.schemaVersion, f] as const))(
    'v%i still imports, keeping every item and list',
    (_version, raw) => {
      const parsed = parseLegacyBackup(JSON.stringify(raw));
      expect(parsed.items.map((i) => i.id)).toEqual(raw.data.items.map((i) => i.id));
      expect(parsed.lists.map((l) => l.id)).toEqual(raw.data.lists.map((l) => l.id));
    },
  );
});

describe('parseLegacyBackup', () => {
  const file = (schemaVersion: unknown, data: unknown = { items: [{ id: '1', title: 'A' }] }) =>
    JSON.stringify({ format: BACKUP_FORMAT, schemaVersion, data });

  it('rejects invalid JSON, other formats and newer versions', () => {
    expect(() => parseLegacyBackup('nope')).toThrow(/JSON/);
    expect(() => parseLegacyBackup('{"format":"x"}')).toThrow(/respaldo de Media Tracker/);
    expect(() => parseLegacyBackup(file(LEGACY_BACKUP_VERSION + 1))).toThrow(/más nueva/);
  });

  it('treats files with a missing or invalid version as the first format', () => {
    for (const version of [undefined, 0, -3, 1.5, 'x', null]) {
      expect(parseLegacyBackup(file(version)).items).toHaveLength(1);
    }
  });

  it('drops broken records and fixes unknown values', () => {
    const clean = parseLegacyBackup(
      file(5, { items: [{ id: '2', title: 'B', type: 'bogus' }, { bad: 1 }, null], lists: 'x' }),
    );
    expect(clean.items).toHaveLength(1);
    expect(clean.items[0]?.type).toBe('software');
    expect(clean.lists).toEqual([]);
  });

  it('dates the finished items of a v2 file by their last change', () => {
    const [a, b] = parseLegacyBackup(
      file(2, {
        items: [
          { id: 'a', title: 'A', status: 'completed', updatedAt: 1_760_000_000_000 },
          { id: 'b', title: 'B', status: 'unstarted', updatedAt: 1 },
        ],
      }),
    ).items;
    expect(a?.completedAt).toBe(1_760_000_000_000);
    expect(b?.completedAt).toBeUndefined();
  });

  it('defaults the settings and keeps no secrets', () => {
    const { settings } = parseLegacyBackup(
      file(5, { items: [], settings: { showPlanner: false, tmdbApiKey: 'SECRET' } }),
    );
    expect(settings).toMatchObject({ showPlanner: false, showEnjoying: true });
    expect(JSON.stringify(settings)).not.toContain('SECRET');
  });
});

describe('sanitizeLegacyItem', () => {
  it('keeps metadata and reminder fields and defaults the tags', () => {
    const item = sanitizeLegacyItem({
      id: '1',
      title: 't',
      externalId: 'tmdb:movie:1',
      overview: 5,
      remind: true,
    });
    expect(item).toMatchObject({ externalId: 'tmdb:movie:1', remind: true, tags: [] });
    expect(item?.overview).toBeUndefined();
  });

  it('keeps valid seasons and drops invalid ones', () => {
    expect(sanitizeLegacyItem({ id: '1', title: 't', seasons: [10, 0, 8] })?.seasons).toEqual([
      10, 8,
    ]);
    expect(sanitizeLegacyItem({ id: '1', title: 't', seasons: 'x' })?.seasons).toBeUndefined();
  });
});

describe('legacy backup migrations', () => {
  // Tests register fake migrations; put the real ones back afterwards.
  const real = { ...BACKUP_MIGRATIONS };
  const clear = () => {
    for (const key of Object.keys(BACKUP_MIGRATIONS))
      Reflect.deleteProperty(BACKUP_MIGRATIONS, key);
  };
  beforeEach(clear);
  afterEach(() => {
    clear();
    Object.assign(BACKUP_MIGRATIONS, real);
  });

  it('has a migration for every step up to the last legacy version', () => {
    for (let v = 1; v < LEGACY_BACKUP_VERSION; v++) expect(real[v]).toBeTypeOf('function');
  });

  it('upgrades an old file one version at a time, in order', () => {
    const calls: number[] = [];
    BACKUP_MIGRATIONS[1] = (d) => {
      calls.push(1);
      return { ...d, step: [...((d.step as string[] | undefined) ?? []), 'v1->v2'] };
    };
    BACKUP_MIGRATIONS[2] = (d) => {
      calls.push(2);
      return { ...d, step: [...((d.step as string[] | undefined) ?? []), 'v2->v3'] };
    };
    expect(migrateBackupData({}, 1, 3)).toEqual({ step: ['v1->v2', 'v2->v3'] });
    expect(calls).toEqual([1, 2]);
  });

  it('fails loudly when a migration step is missing', () => {
    expect(() => migrateBackupData({}, 1, 3)).toThrow(/falta el paso de 1 a 2/);
  });
});
