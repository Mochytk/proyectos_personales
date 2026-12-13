import { describe, expect, it } from 'vitest';
import { parseLocalDate as d } from '../dates/local-date';
import { latestByType } from './body';

const metric = (
  metricTypeId: string,
  localDate: string,
  value: number,
  deletedAt: string | null = null,
) => ({
  metricTypeId,
  localDate: d(localDate),
  value,
  deletedAt,
});

describe('latestByType', () => {
  it('keeps the most recent value of each type and ignores deleted ones', () => {
    const latest = latestByType([
      metric('weight', '2026-12-08', 79),
      metric('weight', '2026-12-15', 78.4),
      metric('weight', '2026-12-16', 70, '2026-12-16T10:00:00Z'),
      metric('waist', '2026-12-01', 84),
    ]);
    expect(latest.get('weight')).toEqual({ localDate: '2026-12-15', value: 78.4 });
    expect(latest.get('waist')).toEqual({ localDate: '2026-12-01', value: 84 });
    expect(latest.has('neck')).toBe(false);
  });
});
