import { describe, expect, it } from 'vitest';
import { describeLine } from '../../src/books/book-line-runs.ts';
import { markFoundRuns } from '../../src/books/book-text-runs.ts';

const mark = (line: string, words: readonly string[]) =>
  markFoundRuns(describeLine(line).runs, words).map(({ text, face, isFound = false }) => [
    text,
    face,
    isFound,
  ]);

describe('mots cherchés dans un alinéa', () => {
  it('sont plus gras ; une italique garde sa forme, et aucun mot ne change', () => {
    expect(mark('1. Le petit bateau est ⟦petit⟧.', ['petit'])).toEqual([
      ['1. ', 'regular', false],
      ['Le ', 'regular', false],
      ['petit', 'semiBold', true],
      [' bateau est ', 'regular', false],
      ['petit', 'italic', true],
      ['.', 'regular', false],
    ]);
  });

  it('sans mot, les morceaux ne changent pas', () => {
    const { runs } = describeLine('Le vent.');
    expect(markFoundRuns(runs, [])).toBe(runs);
  });
});
