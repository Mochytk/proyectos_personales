type PersistableStorage = Pick<StorageManager, 'persisted' | 'persist'>;

// Asks the browser not to evict the local database (ADR 0002). On iOS, WebKit can clear a
// site's data after weeks without use unless it is persistent. The browser decides by its
// own heuristics (an installed home-screen app counts), so a refusal is normal and silent:
// the server copy still lets a full sync restore what was already synced.
export async function requestPersistentStorage(
  // Typed as always present, but missing in older browsers and insecure contexts.
  storage: PersistableStorage | undefined,
): Promise<boolean> {
  if (!storage) return false;
  try {
    return (await storage.persisted()) || (await storage.persist());
  } catch {
    return false;
  }
}
