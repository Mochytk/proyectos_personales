import { normalizeTitle, type Item, type MediaType, type Status } from '@media-tracker/shared';

export type SortKey = 'recent' | 'a_z' | 'z_a' | 'rating';

export const SORT_LABELS: Record<SortKey, string> = {
  recent: 'Recientes',
  a_z: 'A a Z',
  z_a: 'Z a A',
  rating: 'Mejor calificados',
};

export interface LibraryQuery {
  text: string;
  type: MediaType | '';
  status: Status | '';
  sort: SortKey;
}

// Search matches the normalized title, so case, accents and punctuation do not matter.
export function queryItems(items: Item[], { text, type, status, sort }: LibraryQuery): Item[] {
  const needle = normalizeTitle(text);
  const byTitle = (a: Item, b: Item) => a.normalizedTitle.localeCompare(b.normalizedTitle, 'es');
  return items
    .filter(
      (i) =>
        (!needle || i.normalizedTitle.includes(needle)) &&
        (!type || i.type === type) &&
        (!status || i.status === status),
    )
    .sort((a, b) =>
      sort === 'a_z'
        ? byTitle(a, b)
        : sort === 'z_a'
          ? byTitle(b, a)
          : sort === 'rating'
            ? (b.rating ?? 0) - (a.rating ?? 0) || byTitle(a, b)
            : b.updatedAt - a.updatedAt,
    );
}
