// L'endroit demandé par l'adresse : ce qui se lit, ce qui s'ignore, le bloc où il mène.
import { describe, expect, test } from 'vitest';
import { buildMassPage } from '../../../src/screens/mass/mass-page.ts';
import { findRequestedBlock, readPlaceRequest } from '../../../src/screens/mass/requested-place.ts';
import { LOREM, mass, NO_TEXTS, omittedPart, paragraph, part, piece, SETTINGS } from './mass-fixtures.ts';

describe('readPlaceRequest', () => {
  test('lit une partie, et une ligne', () => {
    expect(readPlaceRequest({ partie: 'canon', ligne: '42' })).toEqual({ part: 'canon', rank: 42 });
    expect(readPlaceRequest({ partie: 'last-gospel' })).toEqual({ part: 'last-gospel', rank: null });
  });

  test.each([
    {},
    { partie: 'vespres' },
    { partie: '' },
    { partie: 'Canon' },
    { partie: ['canon', 'creed'] },
    { ligne: '4' },
  ])('une partie inconnue est ignorée : %o', (params) => {
    expect(readPlaceRequest(params)).toBeNull();
  });

  test.each(['-1', '1.5', 'douze', '', '99999', ['1', '2']])(
    'une ligne fausse laisse le début de la partie : %o',
    (ligne) => {
      expect(readPlaceRequest({ partie: 'canon', ligne })).toEqual({ part: 'canon', rank: null });
    },
  );
});

describe('findRequestedBlock', () => {
  const composed = mass([
    part('introit', [paragraph(piece(LOREM))]),
    omittedPart('gloria'),
    part('canon', [
      paragraph(piece('!Ipsum'), piece('v. Dolor sit amet.')),
      paragraph(piece('V. Unum\nDuo\nTria\nQuatuor')),
    ]),
  ]);
  const page = buildMassPage(composed, NO_TEXTS, SETTINGS);
  const find = (rank: number | null, source = page) => findRequestedBlock(source, { part: 'canon', rank });

  test('mène à la ligne, ou au titre de sa partie', () => {
    expect(find(1)).toBe('canon-1');
    expect(find(null)).toBe('canon-title');
  });

  test('une ligne au milieu d’une strophe ouvre la strophe', () => {
    const stanza = page.blocks.find(({ kind }) => kind === 'stanza');
    expect(stanza?.id).toBe('canon-3');
    expect(find(5)).toBe('canon-3');
  });

  test('une ligne que les réglages masquent laisse le titre ; une ligne de trop, la fin de la partie', () => {
    const withoutRubrics = buildMassPage(composed, NO_TEXTS, { ...SETTINGS, showRubrics: false });
    expect(find(0)).toBe('canon-0');
    expect(find(0, withoutRubrics)).toBe('canon-title');
    expect(find(1, withoutRubrics)).toBe('canon-1');
    expect(find(500)).toBe('canon-3');
  });

  test('rien si la messe n’a pas la partie, si elle l’omet, ou si rien n’est demandé', () => {
    expect(findRequestedBlock(page, { part: 'creed', rank: 1 })).toBeNull();
    expect(findRequestedBlock(page, { part: 'gloria', rank: null })).toBeNull();
    expect(findRequestedBlock(page, null)).toBeNull();
  });
});
