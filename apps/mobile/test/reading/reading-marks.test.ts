import { describe, expect, it } from 'vitest';
import { findReadPlace } from '../../src/reading/reading-marks.ts';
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
