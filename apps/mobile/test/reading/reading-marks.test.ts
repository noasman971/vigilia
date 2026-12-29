import { describe, expect, it } from 'vitest';
import { findLastTextBlock, findReachedMark, findReadPlace } from '../../src/reading/reading-marks.ts';
import type { ReadingMark } from '../../src/reading/reading-types.ts';

const introit: ReadingMark = { id: 'introit', title: 'Introït', titleLanguage: 'fr', parentId: null };
const canon: ReadingMark = { id: 'canon', title: 'Canon', titleLanguage: 'fr', parentId: null };
const hancIgitur: ReadingMark = {
  id: 'canon-3',
  title: 'Hanc igitur',
  titleLanguage: 'la',
  parentId: 'canon',
};
const marks = [introit, canon, hancIgitur];

describe('le lieu lu', () => {
  it('dit une partie seule', () => {
    expect(findReadPlace(marks, 'introit')).toEqual({ mark: introit, part: null });
  });

  it('dit aussi la partie qui contient le lieu', () => {
    expect(findReadPlace(marks, 'canon-3')).toEqual({ mark: hancIgitur, part: canon });
  });

  it('ne dit rien d’un repère absent, ou sans sa partie', () => {
    expect(findReadPlace(marks, null)).toBeNull();
    expect(findReadPlace(marks, 'credo')).toBeNull();
    expect(findReadPlace([hancIgitur], 'canon-3')).toBeNull();
  });
});

describe('le repère d’un bloc', () => {
  const block = (id: string, partId: string) => ({ id, partId, isPartTitle: id.endsWith('title') });
  const blocks = [
    block('head-massHeading', 'head'),
    block('introit-title', 'introit'),
    block('introit-0', 'introit'),
    block('canon-title', 'canon'),
    block('canon-1', 'canon'),
    block('canon-3', 'canon'),
    block('canon-4', 'canon'),
  ];

  it('est le dernier qui commence avant lui, ou avec lui', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((place) => findReachedMark(marks, blocks, place))).toEqual([
      ...[-1, 0, 0, 1, 1, 2, 2],
    ]);
  });

  it('la fin du texte est le dernier bloc d’une partie, pas la touche qui le suit', () => {
    expect(findLastTextBlock(marks, [...blocks, block('end-nextHour', 'end')])).toBe(6);
    // Le début d'une longue page, montré seul, n'a pas de repères : on n'en connaît pas la fin.
    expect(findLastTextBlock([], blocks)).toBe(-1);
  });

  it('ne compte pas un repère sans bloc', () => {
    expect(findReachedMark([hancIgitur], blocks.slice(0, 5), 4)).toBe(-1);
  });
});
