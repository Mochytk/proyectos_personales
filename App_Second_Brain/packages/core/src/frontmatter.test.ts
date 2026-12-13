import { describe, expect, it } from 'vitest';

import { FrontmatterError, joinNote, splitNote } from './frontmatter';

describe('splitNote / joinNote', () => {
  it('round-trips data and body', () => {
    const data = {
      id: '01K8ZQ3M5V7X9B1D3F5H7K9M2P',
      title: 'Stand: feria "2026"',
      tags: ['feria'],
    };
    const body = 'Primera línea.\n\nSegunda línea.\n';
    expect(splitNote(joinNote(data, body))).toEqual({ data, body });
  });

  it('keeps dates as strings (YAML 1.2 core schema)', () => {
    const { data } = splitNote('---\ncreated_at: 2026-10-23T08:15:02-03:00\n---\nx');
    expect(data.created_at).toBe('2026-10-23T08:15:02-03:00');
  });

  it('accepts CRLF line endings and a byte order mark', () => {
    const { data, body } = splitNote('﻿---\r\ntitle: Hola\r\n---\r\n\r\ncuerpo');
    expect(data).toEqual({ title: 'Hola' });
    expect(body).toBe('cuerpo');
  });

  it.each([
    ['no frontmatter', 'solo texto'],
    ['an unclosed fence', '---\ntitle: x\n'],
    ['a list instead of a map', '---\n- a\n- b\n---\n'],
    ['duplicate keys', '---\ntitle: a\ntitle: b\n---\n'],
    ['aliases (expansion attacks)', '---\na: &x [1, 2]\nb: *x\n---\n'],
    ['invalid YAML', '---\ntitle: [unclosed\n---\n'],
  ])('rejects %s', (_label, text) => {
    expect(() => splitNote(text)).toThrow(FrontmatterError);
  });
});
