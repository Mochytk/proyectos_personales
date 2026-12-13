import { backfillCompletedAt } from '../completion';
import { sagaKey } from '../ids';
import { MEDIA_TYPES, STATUSES, type Item } from '../schema';
import { sanitizeNextEpisode, sanitizeSeasons } from '../seasons';
import { sanitizeSmartFilters } from '../smartLists';
import { assertFileSize, assertRowCount } from './limits';

// Ported from MediaTracker/store/backup.ts (the app being replaced). The legacy shapes live here
// only to be read and converted (legacy.ts); nothing else in the new app uses them.

export const BACKUP_FORMAT = 'media-tracker-backup';

/** Last version of the legacy backup format. The new app's own format starts at 6 (backup.ts). */
export const LEGACY_BACKUP_VERSION = 5;

export interface LegacySaga {
  name: string;
  number?: number;
}

export interface LegacyItem {
  id: string;
  title: string;
  subtitle?: string;
  type: Item['type'];
  status: Item['status'];
  progress: number;
  totalCheckpoints?: number;
  currentCheckpoint?: number;
  checkpointType?: Item['checkpointType'];
  seasons?: number[];
  nextEpisode?: Item['nextEpisode'];
  rating?: number;
  tags: string[];
  notes?: string;
  dueDate?: number;
  dueHasTime?: boolean;
  remind?: boolean;
  notifiedAt?: number;
  // Unlike the legacy code, missing dates stay missing: the converter fills them from a given
  // `now`, so converting the same file twice gives the same rows.
  createdAt?: number;
  updatedAt?: number;
  completedAt?: number;
  listId?: string;
  saga?: LegacySaga;
  externalId?: string;
  posterUrl?: string;
  overview?: string;
  releaseDate?: string;
}

export interface LegacyList {
  id: string;
  name: string;
  isPinned: boolean;
  type: 'todo' | 'collection';
  layoutStyle?: unknown;
  itemShape?: unknown;
  sortOrder?: unknown;
  isSmartList?: boolean;
  smartFilters?: ReturnType<typeof sanitizeSmartFilters>;
  updatedAt?: number;
}

export type LegacySettings = Record<string, unknown>;

export interface LegacyData {
  items: LegacyItem[];
  lists: LegacyList[];
  settings: LegacySettings;
}

type BackupData = Record<string, unknown>;

/** `BACKUP_MIGRATIONS[n]` upgrades the `data` of a version-n file to version n + 1. */
export const BACKUP_MIGRATIONS: Record<number, (data: BackupData) => BackupData> = {
  // v1 -> v2: books gained an optional `saga`. Old files simply have none.
  1: (data) => data,
  // v2 -> v3: items gained `completedAt`. Finished items from older files are dated by their last change.
  2: (data) =>
    Array.isArray(data.items) ? { ...data, items: backfillCompletedAt(data.items) } : data,
  // v3 -> v4: lists gained an optional `updatedAt`. Old lists have none and count as the oldest copy.
  3: (data) => data,
  // v4 -> v5: smart-list filters gained statuses, tags and "not touched for N days".
  4: (data) => data,
};

/** Upgrades `data` from an older file version to `toVersion`, one step at a time. */
export function migrateBackupData(
  data: BackupData,
  fromVersion: number,
  toVersion: number = LEGACY_BACKUP_VERSION,
): BackupData {
  let current = data;
  for (let version = fromVersion; version < toVersion; version++) {
    const migrate = BACKUP_MIGRATIONS[version];
    if (!migrate) {
      throw new Error(
        `No hay forma de importar un respaldo de la versión ${String(fromVersion)} (falta el paso de ${String(version)} a ${String(version + 1)}).`,
      );
    }
    current = migrate(current);
  }
  return current;
}

export const DEFAULT_LEGACY_SETTINGS: LegacySettings = {
  showEnjoying: true,
  showPlanner: true,
  showLogbook: true,
  pileLayoutStyle: 'simple_list',
  pileItemShape: 'square',
};

const CHECKPOINT_TYPES = ['episodes', 'pages', 'chapters', 'levels', 'percentage'];
const MAX_SAGA_NAME = 120;

export const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const optNum = (v: unknown) => (isNum(v) ? v : undefined);
const optStr = (v: unknown) => (typeof v === 'string' ? v : undefined);
const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === 'string' && (list as readonly string[]).includes(v);

function sanitizeSaga(raw: unknown): LegacySaga | undefined {
  if (!isObject(raw) || typeof raw.name !== 'string') return undefined;
  const name = raw.name.trim().replace(/\s+/g, ' ').slice(0, MAX_SAGA_NAME);
  if (!name || !sagaKey(name)) return undefined;
  const { number } = raw;
  return typeof number === 'number' && Number.isFinite(number) && number > 0
    ? { name, number }
    : { name };
}

/** Returns a clean legacy item, or undefined if the record is too broken to keep. */
export function sanitizeLegacyItem(raw: unknown): LegacyItem | undefined {
  if (!isObject(raw) || typeof raw.id !== 'string' || !raw.id || typeof raw.title !== 'string') {
    return undefined;
  }
  return {
    id: raw.id,
    title: raw.title,
    subtitle: optStr(raw.subtitle),
    type: isOneOf(MEDIA_TYPES, raw.type) ? raw.type : 'software',
    status: isOneOf(STATUSES, raw.status) ? raw.status : 'unstarted',
    progress: isNum(raw.progress) ? raw.progress : 0,
    totalCheckpoints: optNum(raw.totalCheckpoints),
    currentCheckpoint: optNum(raw.currentCheckpoint),
    checkpointType: isOneOf(CHECKPOINT_TYPES, raw.checkpointType)
      ? (raw.checkpointType as Item['checkpointType'])
      : undefined,
    seasons: sanitizeSeasons(raw.seasons),
    nextEpisode: sanitizeNextEpisode(raw.nextEpisode),
    rating: optNum(raw.rating),
    tags: Array.isArray(raw.tags) ? raw.tags.filter((t): t is string => typeof t === 'string') : [],
    notes: optStr(raw.notes),
    dueDate: optNum(raw.dueDate),
    dueHasTime: raw.dueHasTime === true ? true : undefined,
    remind: raw.remind === true ? true : undefined,
    notifiedAt: optNum(raw.notifiedAt),
    createdAt: optNum(raw.createdAt),
    updatedAt: optNum(raw.updatedAt),
    completedAt: optNum(raw.completedAt),
    listId: optStr(raw.listId),
    saga: sanitizeSaga(raw.saga),
    externalId: optStr(raw.externalId),
    posterUrl: optStr(raw.posterUrl),
    overview: optStr(raw.overview),
    releaseDate: optStr(raw.releaseDate),
  };
}

export function sanitizeLegacyList(raw: unknown): LegacyList | undefined {
  if (!isObject(raw) || typeof raw.id !== 'string' || !raw.id || typeof raw.name !== 'string') {
    return undefined;
  }
  return {
    id: raw.id,
    name: raw.name,
    isPinned: raw.isPinned === true,
    type: raw.type === 'todo' ? 'todo' : 'collection',
    layoutStyle: raw.layoutStyle,
    itemShape: raw.itemShape,
    sortOrder: raw.sortOrder,
    isSmartList: raw.isSmartList === true ? true : undefined,
    smartFilters: sanitizeSmartFilters(raw.smartFilters),
    updatedAt: optNum(raw.updatedAt),
  };
}

const KNOWN_SETTINGS = [
  'showEnjoying',
  'showPlanner',
  'showLogbook',
  'pileLayoutStyle',
  'pileItemShape',
];

/** Only the settings the new app keeps; anything else (API keys included) is dropped. */
export function sanitizeLegacySettings(raw: unknown): LegacySettings {
  const settings: LegacySettings = { ...DEFAULT_LEGACY_SETTINGS };
  if (isObject(raw)) {
    for (const key of KNOWN_SETTINGS) {
      if (Object.hasOwn(raw, key)) settings[key] = raw[key];
    }
  }
  return settings;
}

export function sanitizeLegacyData(raw: unknown): LegacyData {
  const src = isObject(raw) ? raw : {};
  const keep = <T>(list: unknown, sanitize: (r: unknown) => T | undefined): T[] =>
    (Array.isArray(list) ? list : []).map(sanitize).filter((r): r is T => r !== undefined);
  return {
    items: keep(src.items, sanitizeLegacyItem),
    lists: keep(src.lists, sanitizeLegacyList),
    settings: sanitizeLegacySettings(src.settings),
  };
}

/**
 * Reads an already parsed legacy backup (v1 to v5), upgrading old formats.
 * Throws an Error with a user-facing (Spanish) message.
 */
export function legacyBackupFromJson(
  parsed: unknown,
  currentVersion: number = LEGACY_BACKUP_VERSION,
): LegacyData {
  if (!isObject(parsed) || parsed.format !== BACKUP_FORMAT || !isObject(parsed.data)) {
    throw new Error('Este archivo no es un respaldo de Media Tracker.');
  }
  // Files without a version predate versioning and use the first format.
  const { schemaVersion } = parsed;
  const fileVersion =
    isNum(schemaVersion) && Number.isInteger(schemaVersion) && schemaVersion >= 1
      ? schemaVersion
      : 1;
  if (fileVersion > currentVersion) {
    throw new Error(
      'El respaldo es de una versión más nueva de la app. Actualiza Media Tracker e inténtalo de nuevo.',
    );
  }
  assertRowCount(parsed.data);
  return sanitizeLegacyData(migrateBackupData(parsed.data, fileVersion, currentVersion));
}

/** Text of a legacy backup file to legacy data. */
export function parseLegacyBackup(
  text: string,
  currentVersion: number = LEGACY_BACKUP_VERSION,
): LegacyData {
  assertFileSize(text);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  return legacyBackupFromJson(parsed, currentVersion);
}
