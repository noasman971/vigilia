// Extrait tiré du texte de la base, jamais du texte replié. Les exemples ne sont pas des textes liturgiques.
import { describe, expect, test } from 'vitest';
import { createExcerpt, highlightTitle } from '../../src/search/excerpt.ts';
import { parseSearchQuery, type SearchQuery } from '../../src/search/query.ts';
import type { ExcerptPiece } from '../../src/search/types.ts';

function parse(typed: string): SearchQuery {
  const query = parseSearchQuery(typed);
  if (query === null) throw new Error('Requête attendue.');
  return query;
}

const join = (pieces: readonly ExcerptPiece[] | null) => pieces?.map(({ text }) => text).join('') ?? null;
const listMatched = (pieces: readonly ExcerptPiece[] | null) =>
  pieces?.filter(({ isMatch }) => isMatch).map(({ text }) => text) ?? null;

/** Mots neutres, assez pour dépasser un extrait. */
const LONG_START = Array.from({ length: 30 }, (_, index) => `initium${index}`).join(' ');
const LONG_END = Array.from({ length: 30 }, (_, index) => `finis${index}`).join(' ');

describe('createExcerpt', () => {
  test('garde les accents et les ligatures, et marque les mots trouvés', () => {
    expect(createExcerpt('v. Arbor cœli, víridis est.', parse('arbor caeli'))).toEqual([
      { text: 'Arbor', isMatch: true },
      { text: ' ', isMatch: false },
      { text: 'cœli', isMatch: true },
      { text: ', víridis est.', isMatch: false },
    ]);
  });

  test('montre la ligne qui réunit le plus de mots', () => {
    const content = 'v. Arbor parva.\nv. Mons altus.\nv. Arbor alta in monte.';
    expect(join(createExcerpt(content, parse('arbor alta')))).toBe('Arbor alta in monte.');
  });

  test('accepte des mots répartis sur plusieurs lignes', () => {
    expect(join(createExcerpt('v. Arbor parva.\nv. Mons altus.', parse('arbor mons')))).toBe('Arbor parva.');
  });

  test('coupe un long texte autour du passage le plus dense, sans couper un mot', () => {
    const content = `v. Arbor ${LONG_START} arbor alta ${LONG_END}`;
    const excerpt = createExcerpt(content, parse('arbor alta'));
    const text = join(excerpt) ?? '';
    expect(listMatched(excerpt)).toEqual(['arbor', 'alta']);
    expect(text.startsWith('… ')).toBe(true);
    expect(text.endsWith(' …')).toBe(true);
    expect(text.length).toBeLessThanOrEqual(124);
    const words = new Set(content.split(' '));
    for (const word of text.split(' ').filter((part) => part !== '…')) expect(words).toContain(word);
  });

  test('écarte un texte dont le mot n’est que dans un jeton ou un renvoi', () => {
    expect(createExcerpt('v. Arbor alta.\n$Per Montem', parse('montem'))).toBeNull();
    expect(createExcerpt('v. Arbor alta.\n&Mons', parse('arbor mons'))).toBeNull();
    expect(createExcerpt('', parse('arbor'))).toBeNull();
  });

  test('trouve une référence', () => {
    expect(listMatched(createExcerpt('!Luc 1:26-38\nv. Arbor.', parse('luc 1:26')))).toEqual([
      'Luc',
      '1',
      '26',
    ]);
  });
});

describe('highlightTitle', () => {
  test('rend le titre entier, sans y lire de marque', () => {
    const title = 'S. Arbóris et Sociórum';
    const pieces = highlightTitle(title, parse('arbor'));
    expect(join(pieces)).toBe(title);
    expect(listMatched(pieces)).toEqual(['Arbóris']);
  });
});
