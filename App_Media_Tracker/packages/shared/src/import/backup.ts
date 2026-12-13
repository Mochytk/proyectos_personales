import {
  Collection,
  CollectionEntry,
  DuplicateDismissal,
  Item,
  List,
  ListEntry,
  Settings,
} from '../schema';
import { convertLegacy } from './legacy';
import { BACKUP_FORMAT, isObject, legacyBackupFromJson } from './legacyBackup';
import { parseLegacySync } from './legacySync';
import { assertFileSize, assertRowCount } from './limits';
import { emptyDataset, type Dataset, type ImportIssue, type ImportResult } from './types';

export { BACKUP_FORMAT };

/**
 * Version of the backup FILE format. It continues the legacy numbering (1 to 5) so one importer
 * reads every file (ADR 0006). Whenever what a file holds changes:
 *   1. bump this number,
 *   2. add the step from the old version (a migration of its `data`),
 *   3. freeze a real export as `test/fixtures/backups/v<new version>.json`.
 * The tests fail if step 3 is forgotten, and they import every frozen fixture.
 *
 * Step 5 to 6 is not in BACKUP_MIGRATIONS: it changes the model, not just a field, and needs the
 * async deterministic ids, so it is `convertLegacy`. From 6 on, steps go in a v6 table.
 */
export const BACKUP_SCHEMA_VERSION = 6;

const TABLE_SCHEMAS = {
  items: Item,
  lists: List,
  listEntries: ListEntry,
  collections: Collection,
  collectionEntries: CollectionEntry,
  duplicateDismissals: DuplicateDismissal,
} as const;

/** The file for `data`: the new model's tables, with no secrets (the settings schema has none). */
export function exportBackup(data: Dataset, now: number): string {
  const { settings, ...tables } = data;
  return JSON.stringify(
    {
      format: BACKUP_FORMAT,
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: new Date(now).toISOString(),
      data: { ...tables, ...(settings && { settings: Settings.parse(settings) }) },
    },
    null,
    2,
  );
}

function parseV6(raw: Record<string, unknown>): ImportResult {
  const data = emptyDataset();
  const issues: ImportIssue[] = [];
  for (const [table, schema] of Object.entries(TABLE_SCHEMAS) as [
    keyof typeof TABLE_SCHEMAS,
    (typeof TABLE_SCHEMAS)[keyof typeof TABLE_SCHEMAS],
  ][]) {
    const rows: unknown = raw[table];
    for (const [index, row] of (Array.isArray(rows) ? (rows as unknown[]) : []).entries()) {
      const parsed = schema.safeParse(row);
      if (parsed.success) (data[table] as unknown[]).push(parsed.data);
      else {
        const [first] = parsed.error.issues;
        const where = first?.path.map(String).join('.') ?? 'row';
        issues.push({ table, index, message: `${where}: ${first?.message ?? 'invalid row'}` });
      }
    }
  }
  if (raw.settings !== undefined) {
    const parsed = Settings.safeParse(raw.settings);
    if (parsed.success) data.settings = parsed.data;
    else issues.push({ table: 'settings', index: 0, message: 'invalid settings' });
  }
  return { data, issues };
}

/**
 * Reads a backup of any version (1 to 6) into the new model. File-level problems throw an Error
 * with a user-facing (Spanish) message; bad rows come back in `issues`. `now` stamps what the
 * file does not date.
 */
export async function importBackup(text: string, now: number): Promise<ImportResult> {
  assertFileSize(text);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  const version =
    isObject(parsed) && Number.isInteger(parsed.schemaVersion)
      ? (parsed.schemaVersion as number)
      : 1;
  if (version > BACKUP_SCHEMA_VERSION) {
    throw new Error(
      'El respaldo es de una versión más nueva de la app. Actualiza Media Tracker e inténtalo de nuevo.',
    );
  }
  if (version < BACKUP_SCHEMA_VERSION) {
    return convertLegacy(legacyBackupFromJson(parsed), now);
  }
  if (!isObject(parsed) || parsed.format !== BACKUP_FORMAT || !isObject(parsed.data)) {
    throw new Error('Este archivo no es un respaldo de Media Tracker.');
  }
  assertRowCount(parsed.data);
  return parseV6(parsed.data);
}

/** Reads a file of the legacy sync folder (`media-tracker-sync`) into the new model. */
export async function importSyncFile(text: string, now: number): Promise<ImportResult> {
  return convertLegacy(parseLegacySync(text), now);
}
