import { describe, expect, it, vi } from 'vitest';
import { requestPersistentStorage } from './persist-storage';

function fakeStorage(persisted: boolean, granted: boolean) {
  return {
    persisted: vi.fn(() => Promise.resolve(persisted)),
    persist: vi.fn(() => Promise.resolve(granted)),
  };
}

describe('requestPersistentStorage', () => {
  it('asks for persistence when the site does not have it yet', async () => {
    const storage = fakeStorage(false, true);
    await expect(requestPersistentStorage(storage)).resolves.toBe(true);
    expect(storage.persist).toHaveBeenCalledOnce();
  });

  it('does not ask again when the site already has it', async () => {
    const storage = fakeStorage(true, true);
    await expect(requestPersistentStorage(storage)).resolves.toBe(true);
    expect(storage.persist).not.toHaveBeenCalled();
  });

  it('reports a refusal', async () => {
    await expect(requestPersistentStorage(fakeStorage(false, false))).resolves.toBe(false);
  });

  it('returns false when the browser has no StorageManager', async () => {
    await expect(requestPersistentStorage(undefined)).resolves.toBe(false);
  });

  it('returns false instead of throwing when the browser rejects the call', async () => {
    const storage = {
      persisted: () => Promise.reject(new Error('SecurityError')),
      persist: () => Promise.resolve(true),
    };
    await expect(requestPersistentStorage(storage)).resolves.toBe(false);
  });
});
