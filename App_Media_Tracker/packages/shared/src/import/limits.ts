// Limits for files that come from outside (docs/amenazas.md). Text length per field is capped
// by the Zod schemas (300 for titles, 10.000 for notes and overviews).

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_ROWS = 50_000;

/** Throws before JSON.parse allocates anything for a file over the size limit. */
export function assertFileSize(text: string): void {
  // UTF-8 uses 1 to 3 bytes per UTF-16 unit, so only a file this long can need the exact count.
  const mayBeTooBig = text.length * 3 > MAX_FILE_BYTES;
  if (
    text.length > MAX_FILE_BYTES ||
    (mayBeTooBig && new TextEncoder().encode(text).length > MAX_FILE_BYTES)
  ) {
    throw new Error('El archivo pesa más de 20 MB. No parece un respaldo de Media Tracker.');
  }
}

/** Throws if the arrays of `data` (and the tombstones of a sync file) hold over 50.000 rows. */
export function assertRowCount(data: Record<string, unknown>): void {
  let rows = 0;
  for (const value of Object.values(data)) {
    if (Array.isArray(value)) rows += value.length;
  }
  const { deleted } = data;
  if (typeof deleted === 'object' && deleted !== null) {
    for (const value of Object.values(deleted as Record<string, unknown>)) {
      if (typeof value === 'object' && value !== null) rows += Object.keys(value).length;
    }
  }
  if (rows > MAX_ROWS) throw new Error('El archivo tiene más de 50.000 elementos.');
}
