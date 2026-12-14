import type { LocalDate } from '../dates/local-date';

// The latest measurement of each type, for "Último: DD-MM-AAAA".
export function latestByType(
  metrics: {
    metricTypeId: string;
    localDate: LocalDate;
    value: number;
    deletedAt: string | null;
  }[],
): Map<string, { localDate: LocalDate; value: number }> {
  const latest = new Map<string, { localDate: LocalDate; value: number }>();
  for (const metric of metrics) {
    if (metric.deletedAt !== null) continue;
    const current = latest.get(metric.metricTypeId);
    if (current === undefined || metric.localDate > current.localDate) {
      latest.set(metric.metricTypeId, { localDate: metric.localDate, value: metric.value });
    }
  }
  return latest;
}
