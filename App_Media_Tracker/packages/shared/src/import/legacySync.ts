import {
  isObject,
  sanitizeLegacyItem,
  sanitizeLegacyList,
  type LegacyItem,
  type LegacyList,
} from './legacyBackup';
import { assertFileSize, assertRowCount } from './limits';

// Ported from MediaTracker/store/sync.ts and tombstones.ts: the file another device wrote into the
// shared folder. It is not a backup: its own version numbering, no settings, and it carries the
// record of what was deleted.

export const SYNC_FORMAT = 'media-tracker-sync';
export const SYNC_SCHEMA_VERSION = 1;

/** id -> time of deletion, as the legacy app kept it. */
export interface LegacyTombstones {
  items: Map<string, number>;
  lists: Map<string, number>;
}

export interface LegacySyncFile {
  deviceId: string;
  /** When the device wrote the file (epoch ms), or 0. */
  savedAt: number;
  items: LegacyItem[];
  lists: LegacyList[];
  deleted: LegacyTombstones;
}

// A Map, so an id like "__proto__" is just a key and never touches the prototype.
function sanitizeTombstones(raw: unknown): Map<string, number> {
  const out = new Map<string, number>();
  if (isObject(raw)) {
    for (const [id, time] of Object.entries(raw)) {
      if (id && typeof time === 'number' && Number.isFinite(time)) out.set(id, time);
    }
  }
  return out;
}

/** Reads a sync file written by the legacy app. Throws an Error with a user-facing message. */
export function parseLegacySync(text: string): LegacySyncFile {
  assertFileSize(text);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('El archivo de sincronización no es un JSON válido.');
  }
  if (!isObject(parsed) || parsed.format !== SYNC_FORMAT || !isObject(parsed.data)) {
    throw new Error('Este archivo no es de la sincronización de Media Tracker.');
  }
  if (typeof parsed.schemaVersion === 'number' && parsed.schemaVersion > SYNC_SCHEMA_VERSION) {
    throw new Error(
      'Otro dispositivo usa una versión más nueva de Media Tracker. Actualiza la app para seguir sincronizando.',
    );
  }
  if (typeof parsed.deviceId !== 'string' || !parsed.deviceId) {
    throw new Error('El archivo de sincronización no indica de qué dispositivo es.');
  }
  const { data } = parsed;
  assertRowCount(data);
  const keep = <T>(list: unknown, sanitize: (r: unknown) => T | undefined): T[] =>
    (Array.isArray(list) ? list : []).map(sanitize).filter((r): r is T => r !== undefined);
  const deleted = isObject(data.deleted) ? data.deleted : {};
  return {
    deviceId: parsed.deviceId,
    savedAt:
      typeof parsed.savedAt === 'number' && Number.isFinite(parsed.savedAt) ? parsed.savedAt : 0,
    items: keep(data.items, sanitizeLegacyItem),
    lists: keep(data.lists, sanitizeLegacyList),
    deleted: {
      items: sanitizeTombstones(deleted.items),
      lists: sanitizeTombstones(deleted.lists),
    },
  };
}
