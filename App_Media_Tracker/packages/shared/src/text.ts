import type { MediaType } from './schema';

const LEADING_ARTICLE = /^(el|la|los|las|un|una|the|a|an) (?=\S)/;

/** Comparison key for duplicates (ADR 0008): no case, accents, punctuation or leading article
 * (el, la, los, las, un, una, the, a, an). */
export function normalizeTitle(title: string): string {
  const clean = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return clean.replace(LEADING_ARTICLE, '');
}

/** Year from `releaseDate` (YYYY-MM-DD), else from a 4-digit subtitle (movies only). */
export function yearFrom(item: {
  releaseDate?: string | undefined;
  subtitle?: string | undefined;
  type: MediaType;
}): number | undefined {
  const fromDate = /^(\d{4})-\d{2}-\d{2}$/.exec(item.releaseDate ?? '')?.[1];
  if (fromDate) return Number(fromDate);
  const fromSubtitle = item.type === 'movie' ? /^\d{4}$/.exec(item.subtitle?.trim() ?? '') : null;
  return fromSubtitle ? Number(fromSubtitle[0]) : undefined;
}
