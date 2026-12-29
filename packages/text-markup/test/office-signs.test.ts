// Signes de l'office : ce qui se montre change, le texte reçu jamais. Textes factices.
import { describe, expect, test } from 'vitest';
import { rawOf, showOfficeSigns, spokenTextOf, textOf, type Block } from '../src/index.ts';
import { describeShown, OFFICE, parse, parseOne } from './support.ts';

const PSALM = { ...OFFICE, parentheses: 'rubric' } as const;

/** Bloc montré d'une ligne ; contrôle au passage que rien de reçu n'est perdu. */
function show(source: string): Block {
  const blocks = showOfficeSigns(parse(source, PSALM));
  expect(rawOf(blocks)).toBe(source);
  return blocks[0]!;
}

describe('verset', () => {
  test.each([
    ['4:2a Lorem ipsum: * dolor sit.', '4:2'],
    ['133:1b Lorem ipsum.', '133:1'],
    ['33:2 Lorem ipsum.', '33:2'],
    ['12b Lorem ipsum.', '12'],
  ])('la lettre de « %s » ne se montre pas', (source, number) => {
    expect(describeShown(show(source))[0]).toBe(`verseNumber:${number}`);
  });

  test('un numéro au milieu du verset reste, sans sa lettre', () => {
    expect(describeShown(show('87:9 Lorem * (10a) ipsum.'))).toEqual([
      'verseNumber:87:9',
      'text:Lorem ',
      'asterisk:*',
      'text: ',
      'verseNumber:10',
      'text:ipsum.',
    ]);
  });

  test('« ‡ » se montre « † », et « † » ne bouge pas', () => {
    const shown = show('4:5 Lorem: ‡ ipsum, † dolor * sit.');
    expect(textOf(shown)).toBe('4:5Lorem: † ipsum, † dolor * sit.');
    expect(shown.pieces.filter(({ raw }) => raw === '‡').map(({ kind }) => kind)).toEqual(['flexa']);
  });

  test('la marque de reprise reste « ‡ », ni rubrique ni médiante, et ne se dit pas', () => {
    const shown = show('90:1 Lorem ipsum: /:‡:/ * dolor ‡ sit.');
    expect(describeShown(shown)).toEqual([
      'verseNumber:90:1',
      'text:Lorem ipsum: ',
      'resumption:‡',
      'text: ',
      'asterisk:*',
      'text: dolor ',
      'flexa:†',
      'text: sit.',
    ]);
    expect(spokenTextOf(shown)).toBe('Lorem ipsum: dolor sit.');
  });

  test('une autre rubrique en petit reste une rubrique', () => {
    expect(describeShown(show('v. Lorem: /:(ipsum):/ dolor.'))).toEqual([
      'text:Lorem: ',
      'rubric:(ipsum)',
      'text: dolor.',
    ]);
  });
});

describe('antienne', () => {
  test.each([
    ['Ant. Lorem * ipsum', 'Lorem * ipsum.'],
    ['Ant. Lorem * ipsum.', 'Lorem * ipsum.'],
    ['Ant. Lorem * ipsum?', 'Lorem * ipsum?'],
    ['Ant. Lorem * ipsum /:‡:/', 'Lorem * ipsum. ‡'],
    ['Ant. Lorem * ipsum. /:‡:/', 'Lorem * ipsum. ‡'],
    ['Ant. Lorem (Allelúja)', 'Lorem (Allelúja)'],
  ])('« %s » se montre « %s »', (source, shown) => {
    expect(textOf(show(source))).toBe(shown);
  });

  test('un autre bloc ne reçoit pas de point', () => {
    for (const source of ['v. Lorem ipsum', 'R. Lorem ipsum', 'V. Lorem ipsum', '!Lorem ipsum'])
      expect(textOf(show(source))).toBe('Lorem ipsum');
  });
});

test('un bloc que rien ne change est rendu tel quel', () => {
  const block = parseOne('R. Lorem ipsum.', PSALM);
  expect(showOfficeSigns([block])[0]).toBe(block);
});
