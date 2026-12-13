import { flattenCollection } from './collections';
import type { Collection, CollectionEntry, Item, MediaType } from './schema';
import { mediaTypeLabelsES } from './smartLists';

export const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export type StatsPeriod = number | 'all';

export interface Stats {
  /** Years that have at least one finished item, newest first. */
  years: number[];
  total: number;
  byType: { type: MediaType; count: number }[];
  /** Finished per month (Jan-Dec) for a single year; empty when the period is "all". */
  byMonth: number[];
  /** Finished per year (oldest first) when the period is "all"; empty for a single year. */
  byYear: { year: number; count: number }[];
  /** Index (0-11) of the month with most items; undefined if there are none or the period is "all". */
  busiestMonth?: number | undefined;
  /** Finished items by stars 1-5 (index 0 = 1 star), and how many have no rating. */
  ratings: { counts: number[]; unrated: number; average?: number | undefined };
  /** Pages of the finished books that are tracked by pages. */
  pages: number;
  /** Episodes of the finished series that are tracked by episodes. */
  episodes: number;
  /** Best rated finished items, best first (ties: most recent first). */
  topRated: Item[];
  /** Sagas whose items are all finished (2 or more), with the last one finished in this period. */
  finishedSagas: string[];
}

/** When an item was finished: `completedAt`, or its last change for data from before that existed. */
export const finishedAt = (item: Item): number => item.completedAt ?? item.updatedAt;

const bump = (list: number[], i: number) => {
  list[i] = (list[i] ?? 0) + 1;
};
const yearOf = (item: Item) => new Date(finishedAt(item)).getFullYear();

/** The sagas of the new model (ADR 0007): collections and the entries that link them. */
export interface SagaData {
  collections: Collection[];
  entries: CollectionEntry[];
}

/**
 * Stats of the finished items. A saga counts as finished when it has 2 or more items, all
 * completed, and at least `plannedCount` of them when the saga declares it.
 */
export function computeStats(
  allItems: Item[],
  period: StatsPeriod,
  sagas: SagaData = { collections: [], entries: [] },
): Stats {
  const items = allItems.filter((i) => i.deletedAt === undefined);
  const finished = items.filter((i) => i.status === 'completed');
  const years = [...new Set(finished.map(yearOf))].sort((a, b) => b - a);
  const inPeriod = period === 'all' ? finished : finished.filter((i) => yearOf(i) === period);

  const typeCounts = new Map<MediaType, number>();
  for (const item of inPeriod) typeCounts.set(item.type, (typeCounts.get(item.type) ?? 0) + 1);
  const byType = [...typeCounts]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type));

  const byMonth = period === 'all' ? [] : Array.from({ length: 12 }, () => 0);
  if (period !== 'all') {
    for (const item of inPeriod) bump(byMonth, new Date(finishedAt(item)).getMonth());
  }
  const peak = byMonth.length ? Math.max(...byMonth) : 0;

  const yearCounts = new Map<number, number>();
  if (period === 'all') {
    for (const item of inPeriod)
      yearCounts.set(yearOf(item), (yearCounts.get(yearOf(item)) ?? 0) + 1);
  }
  const byYear = [...yearCounts]
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => a.year - b.year);

  const counts = [0, 0, 0, 0, 0];
  let unrated = 0;
  let ratingSum = 0;
  let rated = 0;
  for (const item of inPeriod) {
    const stars = Math.round(item.rating ?? 0);
    if (stars >= 1 && stars <= 5) {
      bump(counts, stars - 1);
      ratingSum += stars;
      rated++;
    } else unrated++;
  }

  const size = (item: Item) => item.totalCheckpoints ?? item.currentCheckpoint ?? 0;
  const sum = (type: MediaType, checkpoint: Item['checkpointType']) =>
    inPeriod
      .filter((i) => i.type === type && i.checkpointType === checkpoint)
      .reduce((total, i) => total + size(i), 0);

  const topRated = inPeriod
    .filter((i) => (i.rating ?? 0) >= 1)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || finishedAt(b) - finishedAt(a))
    .slice(0, 3);

  return {
    years,
    total: inPeriod.length,
    byType,
    byMonth,
    byYear,
    busiestMonth: peak > 0 ? byMonth.indexOf(peak) : undefined,
    ratings: { counts, unrated, average: rated > 0 ? ratingSum / rated : undefined },
    pages: sum('book', 'pages'),
    episodes: sum('tv_show', 'episodes'),
    topRated,
    finishedSagas: finishedSagas(items, period, sagas),
  };
}

function finishedSagas(items: Item[], period: StatsPeriod, { collections, entries }: SagaData) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const live = collections.filter((c) => c.deletedAt === undefined);
  const nested = new Set(
    entries
      .filter((e) => e.deletedAt === undefined && e.childKind === 'collection')
      .map((e) => e.childId),
  );
  return live
    .filter((root) => !nested.has(root.id))
    .flatMap((root) => {
      const books = flattenCollection(root.id, live, entries).flatMap((id) => byId.get(id) ?? []);
      const done =
        books.length >= 2 &&
        books.length >= (root.plannedCount ?? 0) &&
        books.every((b) => b.status === 'completed');
      const inPeriod = period === 'all' || Math.max(...books.map(yearOf)) === period;
      return done && inPeriod ? [root.name] : [];
    })
    .sort((a, b) => a.localeCompare(b));
}

export interface Highlight {
  id: 'total' | 'favoriteType' | 'busiestMonth' | 'pages' | 'episodes' | 'sagas';
  /** The big figure or word. */
  value: string;
  /** What it means, in a short sentence. */
  caption: string;
  /** Extra line, e.g. the names of the finished sagas. */
  detail?: string;
}

const formatNumber = (n: number) => n.toLocaleString('es-ES');
const finishedWord = (n: number) => (n === 1 ? 'terminado' : 'terminados');

/** The cards of a year summary, skipping any that have nothing to say. Empty when nothing was finished. */
export function buildHighlights(stats: Stats): Highlight[] {
  if (stats.total === 0) return [];
  const highlights: Highlight[] = [
    {
      id: 'total',
      value: formatNumber(stats.total),
      caption: stats.total === 1 ? 'elemento terminado' : 'elementos terminados',
    },
  ];
  const favorite = stats.byType[0];
  if (favorite) {
    highlights.push({
      id: 'favoriteType',
      value: mediaTypeLabelsES[favorite.type],
      caption: `tu categoría favorita, con ${String(favorite.count)} ${finishedWord(favorite.count)}`,
    });
  }
  if (stats.busiestMonth !== undefined) {
    const count = stats.byMonth[stats.busiestMonth] ?? 0;
    highlights.push({
      id: 'busiestMonth',
      value: MONTH_NAMES[stats.busiestMonth] ?? '',
      caption: `tu mes más activo, con ${String(count)} ${finishedWord(count)}`,
    });
  }
  if (stats.pages > 0) {
    highlights.push({ id: 'pages', value: formatNumber(stats.pages), caption: 'páginas leídas' });
  }
  if (stats.episodes > 0) {
    highlights.push({
      id: 'episodes',
      value: formatNumber(stats.episodes),
      caption: 'episodios vistos',
    });
  }
  if (stats.finishedSagas.length > 0) {
    highlights.push({
      id: 'sagas',
      value: String(stats.finishedSagas.length),
      caption: stats.finishedSagas.length === 1 ? 'saga completada' : 'sagas completadas',
      detail: stats.finishedSagas.join(', '),
    });
  }
  return highlights;
}
