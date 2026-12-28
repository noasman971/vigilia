// La référence latine d'un évangile, dite en français.
import { describe, expect, it } from 'vitest';
import { describeGospelPlace, matchGospel } from '../../src/liturgy/gospel-name.ts';

it.each([
  ['Luc 2:33-40', 'Saint Luc 2, 33-40', 'lc', 2, 33],
  ['Matt 2:1-12', 'Saint Matthieu 2, 1-12', 'mt', 2, 1],
  ['Joann 1:1-14', 'Saint Jean 1, 1-14', 'jn', 1, 1],
  ['Marc. 16:1-7', 'Saint Marc 16, 1-7', 'mc', 16, 1],
])('%s', (latin, reference, book, chapter, verse) => {
  expect(describeGospelPlace(latin)).toEqual({ reference, book, chapter, verse });
});

it.each([null, '', 'Rom 13:11-14', 'Luc'])('%s ne se lit pas', (latin) => {
  expect(describeGospelPlace(latin)).toBeNull();
});

describe('l’évangile de la bibliothèque', () => {
  const known = { book: 'jn', chapter: 1 };

  it('est gardé si c’est celui de la messe montrée', () => {
    expect(matchGospel(known, 'Joann 1:1-14')).toBe(known);
    // Une référence absente ou illisible ne le contredit pas.
    expect(matchGospel(known, null)).toBe(known);
    expect(matchGospel(known, 'Léctio')).toBe(known);
  });

  it('est écarté à Noël, quand l’app ouvre la première messe', () => {
    expect(matchGospel(known, 'Luc 2:1-14')).toBeNull();
    expect(matchGospel(known, 'Joann 20:1-9')).toBeNull();
    expect(matchGospel(undefined, 'Joann 1:1-14')).toBeNull();
  });
});
