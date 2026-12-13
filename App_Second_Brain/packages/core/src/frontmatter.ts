// Splits a note into its YAML frontmatter and Markdown body, and joins them back.
// Notes are untrusted input: YAML 1.2 core schema, no aliases, string keys only, no duplicates.
import { parse, stringify } from 'yaml';

export class FrontmatterError extends Error {}

const FENCE = /^---\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)/;

export function splitNote(text: string): { data: Record<string, unknown>; body: string } {
  const source = text.startsWith('﻿') ? text.slice(1) : text;
  const match = FENCE.exec(source);
  if (!match) throw new FrontmatterError('La nota no tiene frontmatter entre líneas ---.');
  let data: unknown;
  try {
    data = parse(match[1] ?? '', {
      schema: 'core',
      maxAliasCount: 0,
      stringKeys: true,
      uniqueKeys: true,
      prettyErrors: false,
    });
  } catch {
    throw new FrontmatterError('El frontmatter no es YAML válido.');
  }
  data ??= {};
  if (typeof data !== 'object' || Array.isArray(data)) {
    throw new FrontmatterError('El frontmatter tiene que ser un mapa de campos.');
  }
  // One blank line separates frontmatter and body in the canonical form; it is not part of the body.
  const body = source.slice(match[0].length).replace(/^\r?\n/, '');
  return { data: data as Record<string, unknown>, body };
}

export function joinNote(data: Record<string, unknown>, body: string): string {
  return `---\n${stringify(data, { lineWidth: 0 })}---\n\n${body}`;
}
