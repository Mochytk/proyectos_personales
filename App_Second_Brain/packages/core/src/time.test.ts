import { describe, expect, it } from 'vitest';

import { toZonedIso } from './time';

describe('toZonedIso', () => {
  it('writes Santiago summer time with its -03:00 offset', () => {
    expect(toZonedIso(new Date('2026-12-13T12:00:00Z'))).toBe('2026-12-13T09:00:00-03:00');
  });

  it('writes Santiago winter time with its -04:00 offset', () => {
    expect(toZonedIso(new Date('2026-07-01T12:00:00Z'))).toBe('2026-07-01T08:00:00-04:00');
  });

  it('handles the local date change around midnight', () => {
    expect(toZonedIso(new Date('2026-12-14T02:30:15Z'))).toBe('2026-12-13T23:30:15-03:00');
  });
});
