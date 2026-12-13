import { describe, expect, it } from 'vitest';

import { parseFrontmatter } from './note';

// The example from docs/formato-de-nota.md, as parsed YAML.
const valid = {
  schema: 1,
  id: '01K8ZQ3M5V7X9B1D3F5H7K9M2P',
  title: 'Idea para el stand de la feria',
  type: 'voice',
  status: 'inbox',
  tags: ['feria', 'proyecto', 'título'],
  summary: '',
  source: { kind: 'device', device: 'iphone-1', capture_id: '3f9a1c0e7b2d4e6f8a1b3c5d7e9f0a2b' },
  language: 'es-CL',
  created_at: '2026-10-23T08:15:02-03:00',
  captured_at: '2026-10-23T08:14:30-03:00',
  updated_at: '2026-10-23T08:20:11-03:00',
  links: [],
  audio: 'attachments/2026/10/01K8ZQ3M5V7X9B1D3F5H7K9M2P.m4a',
  transcript: 'attachments/2026/10/01K8ZQ3M5V7X9B1D3F5H7K9M2P.transcript.json',
  processed_by: 'rules',
  checksum: `sha256:${'9f2c'.repeat(16)}`,
};

describe('note frontmatter', () => {
  it('accepts the documented example', () => {
    expect(parseFrontmatter(valid).success).toBe(true);
  });

  it('keeps fields written by other editors', () => {
    const result = parseFrontmatter({ ...valid, aliases: ['feria'], cssclass: 'x' });
    expect(result.success && result.data).toMatchObject({ aliases: ['feria'], cssclass: 'x' });
  });

  it('accepts the minimal shape of a fresh capture', () => {
    const fresh = {
      schema: 1,
      id: valid.id,
      title: 'Sin título',
      type: 'note',
      status: 'inbox',
      created_at: valid.created_at,
      captured_at: valid.captured_at,
      updated_at: valid.updated_at,
      processed_by: 'manual',
    };
    const result = parseFrontmatter(fresh);
    expect(result.success).toBe(true);
    expect(result.success && result.data.tags).toEqual([]);
  });

  it.each([
    ['an id that is not a ULID', { id: 'abc' }],
    ['a date without offset', { created_at: '2026-10-23T08:15:02' }],
    ['an unknown status', { status: 'deleted' }],
    ['an unknown type', { type: 'video' }],
    ['a future schema version', { schema: 2 }],
    ['an audio path that leaves the vault', { audio: '../../secreto.m4a' }],
    ['an absolute transcript path', { transcript: '/tmp/x.json' }],
    ['a malformed checksum', { checksum: 'md5:abc' }],
    ['a tag with spaces', { tags: ['dos palabras'] }],
    ['a link that is not a ULID', { links: ['nota-1'] }],
    ['a device source without capture id', { source: { kind: 'device', device: 'iphone-1' } }],
    ['a url source without url', { source: { kind: 'url' } }],
    ['a non-https or non-http url', { source: { kind: 'url', url: 'javascript:alert(1)' } }],
  ])('rejects %s', (_label, change) => {
    expect(parseFrontmatter({ ...valid, ...change }).success).toBe(false);
  });
});
