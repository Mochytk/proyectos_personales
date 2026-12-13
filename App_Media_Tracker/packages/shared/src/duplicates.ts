import type { DuplicateDismissal, Item } from './schema';
import { normalizeTitle } from './text';

export interface DuplicateMatch {
  item: Item;
  /** `strong`: they share an external key. `probable`: same type and title, compatible year. */
  level: 'strong' | 'probable';
}

type Candidate = Pick<Item, 'title' | 'type' | 'externalKeys'> &
  Partial<Pick<Item, 'id' | 'normalizedTitle' | 'year'>>;

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
// A subtitle after ":" is dropped for the comparison; the rest must then match exactly (ADR 0008).
const baseTitle = (title: string) =>
  title.includes(':') ? normalizeTitle(title.slice(0, title.indexOf(':'))) : '';

function push<T>(map: Map<string, T[]>, key: string, value: T) {
  map.set(key, [...(map.get(key) ?? []), value]);
}

/** Indexes `items` once, so a whole import can be checked without scanning them per row. */
export function duplicateFinder(items: Item[], dismissals: DuplicateDismissal[]) {
  const byKey = new Map<string, Item[]>();
  const byTitle = new Map<string, Item[]>();
  const byBase = new Map<string, Item[]>();
  for (const item of items) {
    if (item.deletedAt !== undefined) continue;
    for (const k of item.externalKeys) push(byKey, k, item);
    push(byTitle, `${item.type}|${item.normalizedTitle}`, item);
    const base = baseTitle(item.title);
    if (base) push(byBase, `${item.type}|${base}`, item);
  }
  const dismissed = new Set(
    dismissals.filter((d) => d.deletedAt === undefined).map((d) => pairKey(d.aId, d.bId)),
  );

  return (candidate: Candidate): DuplicateMatch[] => {
    const title = candidate.normalizedTitle ?? normalizeTitle(candidate.title);
    const base = baseTitle(candidate.title);
    const found = new Map<Item, 'strong' | 'probable'>();
    for (const list of [
      byTitle.get(`${candidate.type}|${title}`),
      byBase.get(`${candidate.type}|${title}`),
      base ? byTitle.get(`${candidate.type}|${base}`) : undefined,
    ]) {
      for (const other of list ?? []) {
        if (
          candidate.year === undefined ||
          other.year === undefined ||
          candidate.year === other.year
        ) {
          found.set(other, 'probable');
        }
      }
    }
    for (const k of candidate.externalKeys) {
      for (const other of byKey.get(k) ?? []) found.set(other, 'strong');
    }
    return [...found]
      .filter(([other]) => {
        if (candidate.id === undefined) return true;
        return other.id !== candidate.id && !dismissed.has(pairKey(candidate.id, other.id));
      })
      .map(([item, level]) => ({ item, level }));
  };
}

/** Possible duplicates of `candidate` among `items` (ADR 0008). Deleted rows and dismissed pairs never match. */
export const findDuplicates = (
  candidate: Candidate,
  items: Item[],
  dismissals: DuplicateDismissal[],
): DuplicateMatch[] => duplicateFinder(items, dismissals)(candidate);
