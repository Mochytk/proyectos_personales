// Namespace for every deterministic id in the app. Never change it: existing rows
// would get new ids and devices would stop agreeing on them (ADR 0006).
export const MEDIA_TRACKER_NAMESPACE = '8b7a8d75-aeb2-44c3-a965-07717e89dc55';

// uuidV5('settings', MEDIA_TRACKER_NAMESPACE), precomputed because hashing is async.
// A test checks it still matches.
export const SETTINGS_ID = '01dc0b79-4d32-5e24-a143-2306da983c70';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value: string): boolean => UUID_PATTERN.test(value);

function uuidToBytes(uuid: string): Uint8Array {
  if (!isUuid(uuid)) throw new RangeError(`Not a UUID: ${uuid}`);
  const hex = uuid.replaceAll('-', '');
  const bytes = new Uint8Array(16);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

function bytesToUuid(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-');
}

// Name-based UUID (RFC 9562, section 5.5): SHA-1 of namespace + name,
// stamped with version 5 and the RFC variant. Async because Web Crypto is.
export async function uuidV5(name: string, namespace: string): Promise<string> {
  const namespaceBytes = uuidToBytes(namespace);
  const nameBytes = new TextEncoder().encode(name);
  const input = new Uint8Array(namespaceBytes.length + nameBytes.length);
  input.set(namespaceBytes);
  input.set(nameBytes, namespaceBytes.length);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-1', input)).slice(0, 16);
  hash[6] = ((hash[6] ?? 0) & 0x0f) | 0x50;
  hash[8] = ((hash[8] ?? 0) & 0x3f) | 0x80;
  return bytesToUuid(hash);
}

const appId = (name: string) => uuidV5(name, MEDIA_TRACKER_NAMESPACE);

/** Identity of a saga: "El Imperio Final", " el imperio  final " and "El imperio final" match. */
export const sagaKey = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

// The names below are part of the sync contract: every device must build them the same way.
export const legacyItemId = async (oldId: string) =>
  isUuid(oldId) ? oldId : appId(`legacy-item:${oldId}`);

export const legacyListId = async (oldId: string) =>
  isUuid(oldId) ? oldId : appId(`legacy-list:${oldId}`);

export const legacySagaId = (name: string) => appId(`legacy-saga:${sagaKey(name)}`);

export const listEntryId = (listId: string, itemId: string) =>
  appId(`list_entry:${listId}:${itemId}`);

export const collectionEntryId = (collectionId: string, childId: string) =>
  appId(`collection_entry:${collectionId}:${childId}`);

export const dismissalId = (a: string, b: string) => {
  const [low, high] = a < b ? [a, b] : [b, a];
  return appId(`dismissal:${low}:${high}`);
};
