import { Item } from '@media-tracker/shared';
import { describe, expect, it } from 'vitest';
import { queryItems, type LibraryQuery } from './filters';

const item = (n: number, fields: Record<string, unknown>) =>
  Item.parse({
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    createdAt: 0,
    updatedAt: n,
    progress: 0,
    type: 'book',
    status: 'unstarted',
    ...fields,
  });
const items = [
  item(1, { title: 'Árbol de Prueba', normalizedTitle: 'arbol de prueba', rating: 3 }),
  item(2, {
    title: 'Zeta',
    normalizedTitle: 'zeta',
    type: 'movie',
    status: 'completed',
    rating: 5,
  }),
  item(3, { title: 'Beta', normalizedTitle: 'beta', status: 'completed' }),
];
const base: LibraryQuery = { text: '', type: '', status: '', sort: 'recent' };
const titles = (q: Partial<LibraryQuery>) =>
  queryItems(items, { ...base, ...q }).map((i) => i.title);

describe('queryItems', () => {
  it('searches by normalized title', () => {
    expect(titles({ text: 'ARBOL' })).toEqual(['Árbol de Prueba']);
    expect(titles({ text: 'la zeta' })).toEqual(['Zeta']);
  });
  it('filters by type and status together', () => {
    expect(titles({ type: 'book', status: 'completed' })).toEqual(['Beta']);
  });
  it('sorts', () => {
    expect(titles({})).toEqual(['Beta', 'Zeta', 'Árbol de Prueba']);
    expect(titles({ sort: 'a_z' })).toEqual(['Árbol de Prueba', 'Beta', 'Zeta']);
    expect(titles({ sort: 'z_a' })).toEqual(['Zeta', 'Beta', 'Árbol de Prueba']);
    expect(titles({ sort: 'rating' })).toEqual(['Zeta', 'Árbol de Prueba', 'Beta']);
  });
});
