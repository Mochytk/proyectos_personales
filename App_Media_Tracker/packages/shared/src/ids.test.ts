import { describe, expect, it } from 'vitest';
import {
  MEDIA_TRACKER_NAMESPACE,
  SETTINGS_ID,
  collectionEntryId,
  dismissalId,
  isUuid,
  legacyItemId,
  legacyListId,
  legacySagaId,
  listEntryId,
  sagaKey,
  uuidV5,
} from './ids';

const DNS_NAMESPACE = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';
const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

describe('uuidV5', () => {
  it('matches the known vector for python.org in the DNS namespace', async () => {
    await expect(uuidV5('python.org', DNS_NAMESPACE)).resolves.toBe(
      '886313e1-3b8a-5372-9b90-0c9aee199e5d',
    );
  });

  it('marks the result as version 5 with the RFC variant', async () => {
    const id = await uuidV5('anything', MEDIA_TRACKER_NAMESPACE);
    expect(id[14]).toBe('5');
    expect('89ab').toContain(id[19]);
  });

  it('rejects a malformed namespace', async () => {
    await expect(uuidV5('x', 'not-a-uuid')).rejects.toThrow(RangeError);
  });
});

describe('isUuid', () => {
  it('accepts UUIDs and rejects legacy ids', () => {
    expect(isUuid(A)).toBe(true);
    expect(isUuid('it-movie')).toBe(false);
  });
});

describe('legacy ids', () => {
  it('keeps an id that already is a UUID', async () => {
    await expect(legacyItemId(A)).resolves.toBe(A);
    await expect(legacyListId(A)).resolves.toBe(A);
  });

  it('hashes other ids with a prefix per kind', async () => {
    await expect(legacyItemId('it-movie')).resolves.toBe(
      await uuidV5('legacy-item:it-movie', MEDIA_TRACKER_NAMESPACE),
    );
    await expect(legacyListId('list-1')).resolves.toBe(
      await uuidV5('legacy-list:list-1', MEDIA_TRACKER_NAMESPACE),
    );
    expect(await legacyItemId('x')).not.toBe(await legacyListId('x'));
  });

  it('gives the same saga id however the name is spelled', async () => {
    expect(await legacySagaId('Mistborn')).toBe(await legacySagaId(' mistborn '));
    expect(await legacySagaId('El Imperio Final')).toBe(await legacySagaId('el  imperio final'));
    expect(await legacySagaId('Mistborn')).not.toBe(await legacySagaId('Dune'));
  });
});

describe('sagaKey', () => {
  it('ignores accents, case and extra spaces', () => {
    expect(sagaKey('  Él  Imperio Final ')).toBe('el imperio final');
  });
});

describe('deterministic ids', () => {
  it('listEntryId and collectionEntryId depend on the ordered pair', async () => {
    expect(await listEntryId(A, B)).toBe(await listEntryId(A, B));
    expect(await listEntryId(A, B)).not.toBe(await listEntryId(B, A));
    expect(await collectionEntryId(A, B)).not.toBe(await listEntryId(A, B));
  });

  it('dismissalId does not depend on the order', async () => {
    expect(await dismissalId(A, B)).toBe(await dismissalId(B, A));
    expect(await dismissalId(A, B)).not.toBe(await dismissalId(A, A));
  });

  it('SETTINGS_ID is the v5 of "settings"', async () => {
    await expect(uuidV5('settings', MEDIA_TRACKER_NAMESPACE)).resolves.toBe(SETTINGS_ID);
  });
});
