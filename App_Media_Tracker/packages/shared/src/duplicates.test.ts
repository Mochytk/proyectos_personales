import { describe, expect, it } from 'vitest';
import { findDuplicates } from './duplicates';
import { normalizeTitle } from './text';
import type { DuplicateDismissal, Item } from './schema';
import { makeItem } from './test-utils';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';

type Spec = Pick<Item, 'title' | 'type'> & Partial<Pick<Item, 'year' | 'externalKeys'>>;
const m = (id: string, s: Spec): Item =>
  makeItem({ id, ...s, normalizedTitle: normalizeTitle(s.title) });
const dismissal = (over: Partial<DuplicateDismissal> = {}): DuplicateDismissal => ({
  id: '44444444-4444-4444-8444-444444444444',
  entityKind: 'item',
  aId: A,
  bId: B,
  createdAt: 1,
  updatedAt: 1,
  ...over,
});

const movie = (title: string, year?: number, externalKeys: string[] = []): Spec => ({
  title,
  type: 'movie',
  ...(year === undefined ? {} : { year }),
  externalKeys,
});
const book = (title: string, year?: number): Spec => ({
  title,
  type: 'book',
  ...(year === undefined ? {} : { year }),
});
const game = (title: string, year?: number): Spec => ({
  title,
  type: 'video_game',
  ...(year === undefined ? {} : { year }),
});

type Pair = [name: string, a: Spec, b: Spec, expected: 'strong' | 'probable' | null];

// 40 synthetic pairs: real duplicates, other editions, remakes and namesakes (documento maestro, 7).
const PAIRS: Pair[] = [
  // Real duplicates (16)
  ['same title', movie('Rio Perdido', 2001), movie('Rio Perdido', 2001), 'probable'],
  ['case', movie('RIO PERDIDO', 2001), movie('rio perdido', 2001), 'probable'],
  ['accents', movie('El Camino Sólo', 1999), movie('El camino solo', 1999), 'probable'],
  ['punctuation', movie('¡Viento Norte!', 2010), movie('Viento Norte', 2010), 'probable'],
  ['repeated spaces', book('La   Casa  Azul', 1980), book('La Casa Azul', 1980), 'probable'],
  ['leading article es', book('El Faro Lejano', 1975), book('Faro Lejano', 1975), 'probable'],
  ['leading article en', movie('The Last Harbor', 2015), movie('Last Harbor', 2015), 'probable'],
  ['article a/an', movie('A Quiet Storm', 2008), movie('An Quiet Storm', 2008), 'probable'],
  ['left year missing', movie('Cielo Rojo'), movie('Cielo Rojo', 2003), 'probable'],
  ['right year missing', movie('Cielo Rojo', 2003), movie('Cielo Rojo'), 'probable'],
  ['both years missing', game('Isla Cobalto'), game('Isla Cobalto'), 'probable'],
  [
    'shared key, other titles',
    movie('Sombra Larga', 1990, ['tmdb:movie:900001']),
    movie('Long Shadow', 1990, ['tmdb:movie:900001']),
    'strong',
  ],
  [
    'shared key, other years',
    movie('Sombra Larga', 1990, ['tmdb:movie:900001']),
    movie('Sombra Larga', 1991, ['tmdb:movie:900001']),
    'strong',
  ],
  [
    'one shared key among several',
    movie('Aurora Fría', 2012, ['tmdb:movie:900002', 'wikidata:Q900002']),
    movie('Aurora Fría II', 2020, ['wikidata:Q900002']),
    'strong',
  ],
  [
    'subtitle after colon, same year',
    movie('Marea Alta: El Regreso', 2005),
    movie('Marea Alta', 2005),
    'probable',
  ],
  [
    'subtitle after colon, year missing',
    book('Ciudad de Bronce: Libro Uno', undefined),
    book('Ciudad de Bronce', 1995),
    'probable',
  ],
  // Other editions: another year, so not duplicates (8)
  ['edition 1', book('Camino de Sal', 1980), book('Camino de Sal', 2015), null],
  ['edition 2', book('Las Tres Lunas', 1962), book('Las Tres Lunas', 2001), null],
  ['edition 3', book('Memoria de Hierro', 1999), book('Memoria de Hierro', 2020), null],
  ['edition 4', book('Fuego Lento', 1970), book('Fuego Lento', 1971), null],
  [
    'edition other key',
    movie('Mar Abierto', 2000, ['tmdb:movie:1']),
    movie('Mar Abierto', 2010, ['tmdb:movie:2']),
    null,
  ],
  ['edition accents', book('Árbol de Cenizas', 1988), book('Arbol de Cenizas', 2008), null],
  ['edition article', book('El Jardín Roto', 1955), book('Jardín Roto', 2011), null],
  ['edition game', game('Torre Alta', 2004), game('Torre Alta', 2019), null],
  // Remakes (8)
  ['remake 1', movie('Dune', 1984), movie('Dune', 2021), null],
  ['remake 2', movie('Casa del Lago', 1963), movie('Casa del Lago', 1999), null],
  ['remake 3', movie('Noche Eterna', 1931), movie('Noche Eterna', 1992), null],
  ['remake 4', movie('El Puente Viejo', 1950), movie('El Puente Viejo', 2005), null],
  ['remake 5', game('Ruta Cero', 1998), game('Ruta Cero', 2023), null],
  ['remake 6', movie('Último Tren', 1976), movie('Ultimo Tren', 2016), null],
  ['remake sequel-like', movie('Marea Alta: El Regreso', 2005), movie('Marea Alta', 1990), null],
  [
    'remake keys differ',
    movie('Pez Dorado', 1970, ['tmdb:movie:5']),
    movie('Pez Dorado', 2018, ['tmdb:movie:6']),
    null,
  ],
  // Namesakes (8)
  [
    'book and its film',
    book('Los Vientos del Sur', 1985),
    movie('Los Vientos del Sur', 1985),
    null,
  ],
  ['film and its game', movie('Isla Cobalto', 2002), game('Isla Cobalto', 2002), null],
  ['book and game', book('Torre Alta', 2004), game('Torre Alta', 2004), null],
  ['similar titles', movie('Dune', 2021), movie('Dunk', 2021), null],
  [
    'different subtitles',
    movie('Marea Alta: El Regreso', 2005),
    movie('Marea Alta: La Partida', 2005),
    null,
  ],
  ['prefix only', book('Ciudad', 1995), book('Ciudad de Bronce', 1995), null],
  ['different titles', movie('Luz del Alba', 2000), movie('Luz del Ocaso', 2000), null],
  ['homonym years', movie('Lobo', 1990), movie('Lobo', 2014), null],
];

describe('findDuplicates', () => {
  it('has 40 pairs', () => {
    expect(PAIRS).toHaveLength(40);
  });

  it.each(PAIRS)('%s', (_name, a, b, expected) => {
    const found = findDuplicates(m(A, a), [m(B, b)], []);
    expect(found.map((d) => d.level)).toEqual(expected ? [expected] : []);
    // The relation is symmetric.
    const back = findDuplicates(m(B, b), [m(A, a)], []);
    expect(back.map((d) => d.level)).toEqual(expected ? [expected] : []);
  });

  it('returns the matching item and prefers strong over probable', () => {
    const other = m(B, movie('Sombra Larga', 1990, ['tmdb:movie:900001']));
    const found = findDuplicates(
      m(A, movie('Sombra Larga', 1990, ['tmdb:movie:900001'])),
      [other],
      [],
    );
    expect(found).toEqual([{ item: other, level: 'strong' }]);
  });

  it('works for a candidate without id', () => {
    const candidate: Omit<Item, 'id'> & { id?: string } = m(A, movie('Cielo Rojo', 2003));
    delete candidate.id;
    expect(findDuplicates(candidate, [m(B, movie('Cielo Rojo', 2003))], [])).toHaveLength(1);
  });

  it('never matches the candidate with itself', () => {
    const item = m(A, movie('Cielo Rojo', 2003));
    expect(findDuplicates(item, [item], [])).toEqual([]);
  });

  it('skips deleted rows', () => {
    const deleted = { ...m(B, movie('Cielo Rojo', 2003)), deletedAt: 9 };
    expect(findDuplicates(m(A, movie('Cielo Rojo', 2003)), [deleted], [])).toEqual([]);
  });

  it('skips dismissed pairs, in either order, but not deleted dismissals', () => {
    const candidate = m(B, movie('Cielo Rojo', 2003));
    const items = [m(A, movie('Cielo Rojo', 2003)), m(C, movie('Cielo Rojo', 2003))];
    expect(findDuplicates(candidate, items, [dismissal()]).map((d) => d.item.id)).toEqual([C]);
    expect(findDuplicates(candidate, items, [dismissal({ deletedAt: 5 })])).toHaveLength(2);
  });
});
