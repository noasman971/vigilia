import { describe, expect, it } from 'vitest';
import { listLineSentences } from '../../src/books/book-passages.ts';
import { describeLine } from '../../src/books/book-line-runs.ts';
import { buildLinePieces, findScreenLine } from '../../src/books/line-pieces.ts';

const LINE = '1. Il ⟦part⟧. Il rame. Il chante.';
const { runs } = describeLine(LINE);
const sentences = listLineSentences(LINE, 0);
const [leaves, rows] = sentences;
const show = (color: string | null, text: string) => `${color ?? '-'}:${text}`;
const paint = (...painted: Parameters<typeof buildLinePieces<string>>[2]) =>
  buildLinePieces(runs, sentences, painted).map(({ color, run }) => show(color, run.text));

describe('morceaux d’un alinéa', () => {
  it('aucun mot ne se perd ; le numéro n’est d’aucune phrase', () => {
    const pieces = buildLinePieces(runs, sentences, []);
    expect(pieces.map(({ run }) => run.text).join('')).toBe('1. Il part. Il rame. Il chante.');
    expect(pieces[0]).toMatchObject({ sentence: null, run: { text: '1. ', tone: 'rubric' } });
    expect(pieces.map(({ sentence }) => (sentence === null ? -1 : sentences.indexOf(sentence)))).toEqual([
      -1, 0, 0, 0, 0, 1, 1, 2,
    ]);
  });

  it('deux phrases voisines de même couleur se touchent, sans trou', () => {
    const colors = paint({ ...leaves!, color: 'or' }, { ...rows!, color: 'or' });
    expect(colors.join('|')).toBe('-:1. |or:Il |or:part|or:.|or: |or:Il rame.|or: |-:Il chante.');
  });

  it('un passage dont les bornes ne sont plus celles d’une phrase garde les siennes', () => {
    expect(paint({ line: 0, start: 15, end: 19, color: 'vert' })).toContain('vert:rame');
  });

  it('le plus récent l’emporte', () => {
    expect(paint({ ...rows!, color: 'rose' }, { ...rows!, color: 'or' })).toContain('rose:Il rame.');
  });
});

it('la ligne de l’écran où commence un passage', () => {
  expect(findScreenLine(0, [10, 10])).toBe(0);
  expect(findScreenLine(10, [10, 10])).toBe(1);
  expect(findScreenLine(99, [10, 10])).toBe(1);
  expect(findScreenLine(3, [])).toBe(0);
});
