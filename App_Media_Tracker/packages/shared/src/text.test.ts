import { describe, expect, it } from 'vitest';
import { normalizeTitle, yearFrom } from './text';

describe('normalizeTitle', () => {
  it('ignores accents, case and a leading article', () => {
    expect(normalizeTitle('El Señor de los Anillos')).toBe(normalizeTitle('señor de los anillos'));
    expect(normalizeTitle('The Matrix')).toBe('matrix');
    expect(normalizeTitle('Los Miserables')).toBe('miserables');
    expect(normalizeTitle('Una Casa de Locos')).toBe('casa de locos');
    expect(normalizeTitle('Un Lugar Tranquilo')).toBe('lugar tranquilo');
  });

  it('strips punctuation and collapses spaces', () => {
    expect(normalizeTitle('  Spider-Man:  Far   From Home! ')).toBe('spider man far from home');
  });

  it('keeps a title that is only an article, and articles that are not leading', () => {
    expect(normalizeTitle('The')).toBe('the');
    expect(normalizeTitle('Lord of the Rings')).toBe('lord of the rings');
  });

  it('keeps a subtitle, so sequels differ', () => {
    expect(normalizeTitle('Dune')).not.toBe(normalizeTitle('Dune: Parte dos'));
  });
});

describe('yearFrom', () => {
  it('reads the year of releaseDate', () => {
    expect(yearFrom({ releaseDate: '2021-10-22', type: 'movie' })).toBe(2021);
  });

  it('falls back to a 4-digit subtitle for movies only', () => {
    expect(yearFrom({ subtitle: '1984', type: 'movie' })).toBe(1984);
    expect(yearFrom({ subtitle: '1984', type: 'book' })).toBeUndefined();
    expect(yearFrom({ subtitle: 'Part 2', type: 'movie' })).toBeUndefined();
  });

  it('prefers releaseDate and is undefined without data', () => {
    expect(yearFrom({ releaseDate: '2021-10-22', subtitle: '1984', type: 'movie' })).toBe(2021);
    expect(yearFrom({ type: 'movie' })).toBeUndefined();
  });
});
