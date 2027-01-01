// Étapes d'un long chapitre : on compte ses signes, et la ligne où il s'ouvre se monte avec ce qui la précède.
import type { BookLine } from '@vigilia/content-schema';
import { expect, it } from 'vitest';
import { planChapterStages } from '../../src/books/chapter-stages.ts';

/** Alinéas inventés, de tant de signes. */
const makeLines = (...lengths: readonly number[]): readonly BookLine[] =>
  lengths.map((length) => 'a'.repeat(length));

it('un chapitre ordinaire se monte d’un coup', () => {
  expect(planChapterStages([], 0)).toEqual([]);
  expect(planChapterStages(makeLines(500, 1200, 3000), 0)).toEqual([]);
  // Ce qui reste après la première étape serait vide.
  expect(planChapterStages(makeLines(9000), 0)).toEqual([]);
});

it('un long chapitre : six mille signes d’abord, puis quatre mille à la fois', () => {
  const lines = makeLines(...Array.from({ length: 20 }, () => 1000));
  expect(planChapterStages(lines, 0)).toEqual([6, 10, 14, 18]);
});

it('ouvert plus loin, la première étape va jusqu’à sa ligne, et six mille signes après', () => {
  const lines = makeLines(...Array.from({ length: 20 }, () => 1000));
  expect(planChapterStages(lines, 9)).toEqual([15, 19]);
  expect(planChapterStages(lines, 19)).toEqual([]);
});

it('une phrase de Vigilia, à la place d’un passage perdu, ne compte pas', () => {
  const missing: BookLine = { missing: 'Ce passage manque dans cette édition.' };
  const lines = [missing, ...makeLines(3000, 3000, 10), missing];
  expect(planChapterStages(lines, 0)).toEqual([3]);
});
