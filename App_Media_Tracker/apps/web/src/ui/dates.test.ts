import { describe, expect, it } from 'vitest';
import { formatDate, formatTime, parseDateTime } from './dates';

describe('dates', () => {
  it('formats local DD-MM-AAAA and HH:MM', () => {
    const ts = new Date(2026, 0, 5, 7, 4).getTime();
    expect(formatDate(ts)).toBe('05-01-2026');
    expect(formatTime(ts)).toBe('07:04');
  });

  it('parses a date, with or without time, in local time', () => {
    expect(parseDateTime('24-12-2026')).toBe(new Date(2026, 11, 24).getTime());
    expect(parseDateTime(' 4/1/2026 ', '18:30')).toBe(new Date(2026, 0, 4, 18, 30).getTime());
  });

  it.each(['', '2026-12-24', '31-02-2026', '32-01-2026', '24-13-2026', 'hoy'])(
    'rejects the date %j',
    (text) => {
      expect(parseDateTime(text)).toBeUndefined();
    },
  );

  it.each(['25:00', '9:30', '12:60', 'tarde'])('rejects the time %j', (time) => {
    expect(parseDateTime('24-12-2026', time)).toBeUndefined();
  });
});
