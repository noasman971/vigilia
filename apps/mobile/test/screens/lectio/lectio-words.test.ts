import { expect, it } from 'vitest';
import { namePassage, presentPlan } from '../../../src/screens/lectio/lectio-words.ts';
import type { Book } from '../../../src/library/library-types.ts';

const BOOKS: Readonly<Record<string, Book>> = {
  gn: { id: 'gn', name: 'Genèse', latinName: 'Genesis', section: 'law', chapterCount: 50 },
  '1s': { id: '1s', name: '1 Samuel (1 Rois)', latinName: 'I Regum', section: 'history', chapterCount: 31 },
  ps: { id: 'ps', name: 'Psaumes', latinName: 'Psalmi', section: 'wisdom', chapterCount: 150 },
};

it.each([
  ['gn', 1, 1, 'Genèse 1'],
  ['gn', 1, 2, 'Genèse 1 et 2'],
  ['1s', 3, 6, '1 Samuel 3 à 6'],
  ['ps', 22, 22, 'Psaume 22'],
  ['ps', 9, 16, 'Psaumes 9 à 16'],
  ['zz', 1, 2, ''],
])('%s, %i à %i : « %s »', (book, first, last, words) => {
  expect(namePassage({ book, first, last }, (id) => BOOKS[id])).toBe(words);
});

it('la présentation dit si les psaumes sont dans le plan', () => {
  const makePlan = (book: string) => ({
    days: Array.from({ length: 260 }, () => ({
      passages: [
        { book: 'gn', first: 1, last: 1 },
        { book, first: 1, last: 1 },
        { book: 'mt', first: 1, last: 1 },
      ],
      ...{ gravure: 'd1', minutes: 1 },
    })),
    scenes: {},
  });
  expect(presentPlan(makePlan('ps'))).toMatch(/En 260 jours, toute la Bible est lue, psaumes compris\.$/);
  expect(presentPlan(makePlan('jb'))).toMatch(
    /En 260 jours, toute la Bible est lue\. Les psaumes sont dans les heures de l’office\.$/,
  );
});
