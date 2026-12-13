import { describe, expect, it } from 'vitest';
import estante from './estante.css?raw';
import fotograma from './fotograma.css?raw';
import portada from './portada.css?raw';

// Tokens of one mode: the light ones come before the dark media query, the dark ones after.
function tokens(css: string, dark: boolean): Record<string, string> {
  const [light = '', night = ''] = css.split('@media');
  const out: Record<string, string> = {};
  for (const source of dark ? [light, night] : [light]) {
    for (const [, name, value] of source.matchAll(/(--p-[\w-]+):\s*(#[0-9a-f]{6})/gi)) {
      if (name && value) out[name] = value;
    }
  }
  return out;
}

const channel = (hex: string, i: number) => {
  const v = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) =>
  0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
// WCAG 2.2 contrast ratio.
function ratio(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

describe.each([
  ['estante', estante],
  ['fotograma', fotograma],
  ['portada', portada],
])('%s contrast', (_name, css) => {
  it.each([false, true])('is 4.5:1 or more (dark: %s)', (dark) => {
    const t = tokens(css, dark);
    const get = (name: string) => {
      const value = t[name];
      if (!value) throw new Error(`Missing token ${name}`);
      return value;
    };
    const [bg, surface, ink, muted, accent, onAccent, accentText] = [
      '--p-bg',
      '--p-surface',
      '--p-ink',
      '--p-muted',
      '--p-accent',
      '--p-on-accent',
      '--p-accent-text',
    ].map(get) as [string, string, string, string, string, string, string];
    const pairs = [
      ratio(ink, bg),
      ratio(ink, surface),
      ratio(muted, bg),
      ratio(muted, surface),
      ratio(onAccent, accent),
      ratio(accentText, bg),
      ratio(accentText, surface),
    ];
    expect(Math.min(...pairs)).toBeGreaterThanOrEqual(4.5);
  });
});
