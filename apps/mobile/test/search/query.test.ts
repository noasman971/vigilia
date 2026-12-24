// De la frappe à la requête de l'index : mots, références, et aucune syntaxe de FTS5 qui passe.
import { describe, expect, test } from 'vitest';
import { findMatchedWords, parseSearchQuery, type SearchQuery } from '../../src/search/query.ts';

function parse(typed: string): SearchQuery {
  const query = parseSearchQuery(typed);
  if (query === null) throw new Error('Requête attendue.');
  return query;
}

describe('parseSearchQuery', () => {
  test.each(['', '   ', 'a', '"', '*', '. , ;', 'é'])('ne cherche rien pour « %s »', (typed) => {
    expect(parseSearchQuery(typed)).toBeNull();
  });

  test('replie les mots, et laisse le dernier incomplet', () => {
    expect(parse('  Arbor CÆLI ')).toEqual({
      words: ['arbor', 'celi'],
      phrase: '"arbor celi" *',
      allWords: '"arbor" "celi" *',
    });
  });

  test('ne laisse passer aucune syntaxe de FTS5', () => {
    expect(parse('title:arbor" OR (NEAR* -unus^').allWords).toBe('"title" "arbor" "or" "near" "unus" *');
  });

  test('garde douze mots au plus', () => {
    expect(parse(Array.from({ length: 30 }, (_, index) => `mot${index}`).join(' ')).words).toHaveLength(12);
  });

  test.each([
    ['Luc 1:26', 'luc 1 26'],
    ['luc 1,26-38', 'luc 1 26'],
    ['1 Cor 13, 4', '1 cor 13 4'],
    ['Ps 24', 'ps 24'],
    ['Joann. 1:1-14', 'ioann 1 1'],
  ])('cherche la référence « %s » d’un seul tenant', (typed, reference) => {
    const expected = {
      words: reference.split(' '),
      phrase: `"${reference}" *`,
      allWords: `"${reference}" *`,
    };
    expect(parse(typed)).toEqual(expected);
  });

  test('ne prend pas pour une référence des mots suivis d’un nombre', () => {
    expect(parse('arbor unus 3').allWords).toBe('"arbor" "unus" "3" *');
  });
});

describe('findMatchedWords', () => {
  test('veut le mot entier, sauf pour le dernier', () => {
    const query = parse('arbor cel');
    expect(findMatchedWords('Arbor', query)).toEqual(['arbor']);
    expect(findMatchedWords('arbores', query)).toEqual([]);
    expect(findMatchedWords('cœlórum', query)).toEqual(['cel']);
  });

  test('laisse un mot répondre à deux mots tapés', () => {
    expect(findMatchedWords('Arbor', parse('arbor arb'))).toEqual(['arbor', 'arb']);
  });
});
