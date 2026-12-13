// Frontmatter of a vault note, version 1 (docs/formato-de-nota.md).
// Unknown keys are kept, so fields written by other editors survive a rewrite.
import * as z from 'zod';

import { isSafeVaultPath } from './paths';
import { isUlid } from './ulid';

export const NOTE_SCHEMA_VERSION = 1;

const ulid = z.string().refine(isUlid, 'debe ser un ULID');
const dateTime = z.iso.datetime({ offset: true });
const vaultPath = z.string().refine(isSafeVaultPath, 'debe ser una ruta dentro de la bóveda');
const tag = z
  .string()
  .regex(/^[\p{Ll}\p{N}][\p{Ll}\p{N}-]{0,39}$/u, 'etiqueta en minúsculas, sin espacios');
const captureId = z.string().regex(/^[0-9a-f]{32}$/, 'capture_id de 32 hexadecimales');
const webUrl = z.url({ protocol: /^https?$/ });

export const NOTE_TYPES = ['idea', 'voice', 'link', 'document', 'import', 'note'] as const;
export const NOTE_STATUSES = ['inbox', 'processed', 'archived'] as const;

export const NoteSource = z.discriminatedUnion('kind', [
  z.looseObject({
    kind: z.literal('device'),
    device: z.string().min(1).max(40),
    capture_id: captureId,
  }),
  z.looseObject({ kind: z.literal('url'), url: webUrl }),
  z.looseObject({ kind: z.literal('file'), file: z.string().min(1).max(255) }),
  z.looseObject({ kind: z.literal('import'), file: z.string().min(1).max(255) }),
  z.looseObject({ kind: z.literal('manual') }),
]);

export const NoteFrontmatter = z.looseObject({
  schema: z.literal(NOTE_SCHEMA_VERSION),
  id: ulid,
  title: z.string().min(1).max(200),
  type: z.enum(NOTE_TYPES),
  status: z.enum(NOTE_STATUSES),
  tags: z.array(tag).max(50).default([]),
  summary: z.string().max(2000).default(''),
  source: NoteSource.optional(),
  language: z.string().max(20).optional(),
  created_at: dateTime,
  captured_at: dateTime,
  updated_at: dateTime,
  links: z.array(ulid).max(200).default([]),
  audio: vaultPath.optional(),
  transcript: vaultPath.optional(),
  processed_by: z.enum(['manual', 'claude', 'rules']),
  checksum: z
    .string()
    .regex(/^sha256:[0-9a-f]{64}$/, 'checksum sha256:<64 hexadecimales>')
    .optional(),
});

export type NoteFrontmatter = z.infer<typeof NoteFrontmatter>;

export function parseFrontmatter(value: unknown) {
  return NoteFrontmatter.safeParse(value);
}
