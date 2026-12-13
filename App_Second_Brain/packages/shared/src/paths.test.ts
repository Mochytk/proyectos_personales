import { describe, expect, it } from 'vitest';

import { isSafeVaultPath } from './paths';

describe('isSafeVaultPath', () => {
  it('accepts plain relative paths inside the vault', () => {
    expect(isSafeVaultPath('attachments/2026/10/01K8ZQ3M5V7X9B1D3F5H7K9M2P.m4a')).toBe(true);
    expect(isSafeVaultPath('inbox/nota.md')).toBe(true);
  });

  it.each([
    '../fuera.md',
    'attachments/../../etc/passwd',
    '/Users/alguien/nota.md',
    'C:/Windows/system.ini',
    'attachments\\..\\x',
    'attachments//x',
    './x',
    '',
    'attachments/\u0000x',
  ])('rejects %j', (path) => {
    expect(isSafeVaultPath(path)).toBe(false);
  });
});
