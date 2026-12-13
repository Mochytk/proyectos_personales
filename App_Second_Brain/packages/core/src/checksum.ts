import { createHash } from 'node:crypto';

/** Checksum of a note body, stored in the frontmatter to detect edits made outside the app. */
export function bodyChecksum(body: string): string {
  return `sha256:${createHash('sha256').update(body, 'utf8').digest('hex')}`;
}
