import { describe, expect, it } from 'vitest';
import { resolveStyle } from './style';

describe('resolveStyle', () => {
  it('returns a fixed style as is', () => {
    expect(resolveStyle('portada', '2026-11-23')).toBe('portada');
  });

  it('rotate: the week of 2026-11-23 is estante, then fotograma, portada, estante', () => {
    expect(resolveStyle('rotate', '2026-11-23')).toBe('estante');
    expect(resolveStyle('rotate', '2026-11-29')).toBe('estante'); // Sunday still the same week
    expect(resolveStyle('rotate', '2026-11-30')).toBe('fotograma');
    expect(resolveStyle('rotate', '2026-12-07')).toBe('portada');
    expect(resolveStyle('rotate', '2026-12-14')).toBe('estante');
  });

  it('rotate: works for weeks before the anchor', () => {
    expect(resolveStyle('rotate', '2026-11-22')).toBe('portada');
    expect(resolveStyle('rotate', '2026-11-16')).toBe('portada');
    expect(resolveStyle('rotate', '2026-11-15')).toBe('fotograma');
    expect(resolveStyle('rotate', '2026-11-09')).toBe('fotograma');
    expect(resolveStyle('rotate', '2026-11-02')).toBe('estante');
    expect(resolveStyle('rotate', '2024-01-01')).toBe('portada');
  });

  it('rejects a malformed date', () => {
    expect(() => resolveStyle('rotate', '23-11-2026')).toThrow(RangeError);
  });
});
