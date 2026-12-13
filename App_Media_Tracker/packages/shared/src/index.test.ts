import { describe, expect, it } from 'vitest';
import { MEDIA_TYPES } from './index';

describe('MEDIA_TYPES', () => {
  it('lists each type once', () => {
    expect(new Set(MEDIA_TYPES).size).toBe(MEDIA_TYPES.length);
  });
});
