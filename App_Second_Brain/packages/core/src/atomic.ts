// Atomic file replacement: temp file in the same folder, fsync, rename, fsync the folder.
// A crash leaves either the old file or the new one, never half of each.
import { randomUUID } from 'node:crypto';
import { open, rename, rm } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

export interface AtomicHooks {
  /** Test seam: runs after the temp file is synced and before the rename. */
  beforeRename?: () => Promise<void>;
}

export async function writeFileAtomic(
  path: string,
  data: string | Uint8Array,
  hooks: AtomicHooks = {},
): Promise<void> {
  const dir = dirname(path);
  const temp = join(dir, `.${basename(path)}.${randomUUID()}.tmp`);
  try {
    const file = await open(temp, 'wx', 0o600);
    try {
      await file.writeFile(data);
      await file.sync();
    } finally {
      await file.close();
    }
    await hooks.beforeRename?.();
    await rename(temp, path);
  } catch (error) {
    await rm(temp, { force: true });
    throw error;
  }
  // Persist the rename itself.
  const folder = await open(dir, 'r');
  try {
    await folder.sync();
  } finally {
    await folder.close();
  }
}
