// Psautier latin de la base de contenu : lisible sans bibliothèque, un verset sur deux lignes compris.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TextLookup } from '@vigilia/content-reader';
import { listLineNumbers, PSALM_COUNT, readPsalm } from '../../../src/screens/bible/psalter.ts';
import { createShelf } from '../../../src/screens/bible/shelf.ts';
import { createFantasyPsalter } from './fantasy-bibles.ts';

const psalter = createFantasyPsalter();
afterEach(() => vi.restoreAllMocks());

describe('un psaume', () => {
  it('deux lignes d’un même verset n’en font qu’un, son numéro écrit une fois', () => {
    const [first] = readPsalm(psalter, 109);
    expect(first).toMatchObject({
      number: 1,
      text: 'Dixit fábula magnæ rosæ: Sede hic. Donec ponam pœnam, finem.',
    });
    const numbers = first?.pieces?.filter(({ kind }) => kind === 'verseNumber') ?? [];
    expect(numbers.map((piece) => ('text' in piece ? piece.text : ''))).toEqual(['1']);
    expect(readPsalm(psalter, 109).map(({ number }) => number)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('une antienne mêlée aux versets n’en est pas un, mais compte pour une ligne', () => {
    expect(readPsalm(psalter, 94).map(({ number }) => number)).toEqual([1, 2, 4]);
    expect(listLineNumbers(psalter, 94)).toEqual([1, null, 2, null, 4]);
  });

  it('ni l’astérisque ni le numéro ne se disent au lecteur d’écran', () => {
    const { spoken = '' } = readPsalm(psalter, 109)[1] ?? {};
    expect(spoken).toContain('centésimi noni');
    expect(spoken).not.toMatch(/[*:]/);
  });

  it('garde ce que la base porte, trous compris', () => {
    expect(readPsalm(psalter, 8).map(({ number }) => number)).toEqual([2, 3, 4, 5, 6, 8, 9, 10]);
  });
});

it('sans bibliothèque, les cent cinquante psaumes s’ouvrent', () => {
  const [reading] = createShelf(psalter, null).offered;
  expect(reading.countChapters('ps')).toBe(PSALM_COUNT);
  for (let psalm = 1; psalm <= PSALM_COUNT; psalm += 1) {
    expect([psalm, reading.readChapter('ps', psalm).length > 0]).toEqual([psalm, true]);
  }
  for (const [book, chapter] of [
    ['ps', 0],
    ['ps', 151],
    ['jn', 1],
  ] as const) {
    expect(reading.readChapter(book, chapter)).toEqual([]);
  }
  expect(reading.countChapters('jn')).toBe(0);
});

it('un psaume illisible se lit vide : l’app ne s’arrête pas', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const broken: TextLookup = {
    ...psalter,
    findVariants: () => {
      throw new Error('page abîmée');
    },
  };
  expect(readPsalm(broken, 109)).toEqual([]);
});
