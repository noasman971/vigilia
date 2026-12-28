// Mise en page d'un chapitre : quelle qu'elle soit, chaque verset des deux Bibles paraît, une fois, dans l'ordre.
import { describe, expect, it } from 'vitest';
import type { ReadVerse } from '../../../src/screens/bible/shelf.ts';
import { groupAnswers, listParagraphs } from '../../../src/screens/bible/verse-groups.ts';

const makeVerses = (numbers: readonly number[], ends: readonly number[] = []): readonly ReadVerse[] =>
  numbers.map((number) => ({ number, text: `verset ${number}`, endsParagraph: ends.includes(number) }));
const listNumbers = (count: number) => Array.from({ length: count }, (_, index) => index + 1);
const listShown = (verses: readonly ReadVerse[]) => verses.map(({ number }) => number);

describe('deux Bibles, verset sous verset', () => {
  it.each([
    ['mêmes numéros', [1, 2, 3], [1, 2, 3], {}, { 1: [1], 2: [2], 3: [3] }],
    ['le titre, que le psautier latin ne garde pas', [3, 4], [1, 2, 3, 4], [1, 2], { 3: [3], 4: [4] }],
    ['un verset que la première n’a pas', [1, 2, 4], [1, 2, 3, 4], {}, { 1: [1], 2: [2, 3], 4: [4] }],
    ['un verset que la seconde n’a pas', [1, 2, 3], [1, 3], {}, { 1: [1], 3: [3] }],
    ['plusieurs à la fin', [1], [1, 2, 3], {}, { 1: [1, 2, 3] }],
    ['une seconde Bible vide', [1, 2], [], {}, {}],
  ] as const)('%s', (_name, first, second, titles, under) => {
    const answers = groupAnswers(makeVerses(first), makeVerses(second));
    expect(listShown(answers.before)).toEqual(Array.isArray(titles) ? titles : []);
    expect(
      Object.fromEntries([...answers.under].map(([verse, others]) => [verse, listShown(others)])),
    ).toEqual(under);
  });

  it('aucun verset de la seconde ne se perd ni ne se répète, quels que soient les trous', () => {
    // Toutes les façons d'ôter des versets à un chapitre de six, des deux côtés.
    const subsets = Array.from({ length: 64 }, (_, mask) =>
      listNumbers(6).filter((number) => mask & (1 << (number - 1))),
    );
    for (const first of subsets.filter(({ length }) => length > 0)) {
      for (const second of subsets) {
        const { before, under } = groupAnswers(makeVerses(first), makeVerses(second));
        const shown = [...before, ...first.flatMap((number) => under.get(number) ?? [])];
        expect(listShown(shown)).toEqual(second);
      }
    }
  });
});

describe('alinéas', () => {
  it('chaque verset paraît une fois, dans l’ordre ; un bloc long finit où l’édition marque un alinéa', () => {
    const paragraphs = listParagraphs('jn', makeVerses(listNumbers(40), [2, 14, 20]), 'flow');
    expect(paragraphs?.flatMap(listShown)).toEqual(listNumbers(40));
    expect(paragraphs?.[0]).toHaveLength(14);
    // iOS ne dessine pas un texte sans fin : aucun bloc ne dépasse vingt-quatre versets.
    expect(Math.max(...(paragraphs ?? []).map(({ length }) => length))).toBeLessThanOrEqual(24);
  });

  it('un chapitre court tient en un bloc', () => {
    expect(listParagraphs('jn', makeVerses([1, 2], [2]), 'flow')?.map(listShown)).toEqual([[1, 2]]);
  });

  it('un verset par ligne : si le lecteur le veut, ou dans les psaumes', () => {
    expect(listParagraphs('jn', makeVerses([1, 2], [1]), 'lines')).toBeNull();
    expect(listParagraphs('ps', makeVerses([1, 2], [1]), 'flow')).toBeNull();
    expect(listParagraphs('jb', makeVerses([1, 2], [1]), 'flow')).not.toBeNull();
  });
});
