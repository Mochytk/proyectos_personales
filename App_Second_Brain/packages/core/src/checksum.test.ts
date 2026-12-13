import { describe, expect, it } from 'vitest';

import { bodyChecksum } from './checksum';

describe('bodyChecksum', () => {
  it('is sha256 of the UTF-8 body with the sha256: prefix', () => {
    // printf 'hola' | shasum -a 256
    expect(bodyChecksum('hola')).toBe(
      'sha256:b221d9dbb083a7f33428d7c2a3c3198ae925614d70210e28716ccaa7cd4ddb79',
    );
  });

  it('changes when a single character changes', () => {
    expect(bodyChecksum('título')).not.toBe(bodyChecksum('titulo'));
  });
});
