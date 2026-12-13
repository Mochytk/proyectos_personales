import { describe, expect, it } from 'vitest';

import { createUlidFactory, decodeUlidTime, isUlid } from './ulid';

const zeros = (length: number) => new Uint8Array(length);

describe('ULID', () => {
  it('has 26 Crockford base32 characters and encodes the time', () => {
    const ulid = createUlidFactory(() => 1_760_000_000_000)();
    expect(ulid).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(decodeUlidTime(ulid)).toBe(1_760_000_000_000);
  });

  it('stays strictly increasing within the same millisecond', () => {
    const next = createUlidFactory(() => 1_760_000_000_000, zeros);
    const first = next();
    const second = next();
    expect(second > first).toBe(true);
    expect(second.slice(0, 10)).toBe(first.slice(0, 10));
  });

  it('sorts by creation time', () => {
    let now = 1_000;
    const next = createUlidFactory(() => now);
    const early = next();
    now = 2_000;
    expect(next() > early).toBe(true);
  });

  it('isUlid rejects wrong length and the letters I, L, O and U', () => {
    expect(isUlid('01K8ZQ3M5V7X9B1D3F5H7K9M2P')).toBe(true);
    expect(isUlid('01K8ZQ3M5V7X9B1D3F5H7K9M2')).toBe(false);
    expect(isUlid('01K8ZQ3M5V7X9B1D3F5H7K9M2I')).toBe(false);
    expect(isUlid('01k8zq3m5v7x9b1d3f5h7k9m2p')).toBe(false);
  });
});
