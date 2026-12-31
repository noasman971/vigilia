// Une parole d'un Père par jour : une adresse, et le texte lu dans le livre même. Livres inventés, le dépôt est public.
import { expect, test } from 'vitest';
import { readDailyQuote } from '../../src/links/daily-quote.ts';
import { FATHER_DOCUMENTS } from '../books/fantasy-book.ts';

const LINE = '⟦Le vent⟧ souffle. Il faut rentrer.';
const open = (extra: Readonly<Record<string, unknown>>) => {
  const documents: Readonly<Record<string, unknown>> = {
    ...FATHER_DOCUMENTS,
    'book/lettre/1.1': { lines: [LINE] },
    'links/quotes': { '12-25': ['lettre', '1.1', 0, 0, 16], '02-29': ['lettre', '1.1', 0, 17, 33] },
    ...extra,
  };
  return { readDocument: (name: string) => documents[name] ?? null };
};

test('le même jour, la même parole, d’une année à l’autre ; mot pour mot', () => {
  for (const year of [2026, 2031]) {
    expect(readDailyQuote(open({}), `${year}-12-25`)).toMatchObject({
      book: { author: 'Saint Timon du Phare' },
      passage: { book: 'lettre', chapter: '1.1', line: 0, start: 0, end: 16 },
      text: 'Le vent souffle.',
    });
  }
  expect(readDailyQuote(open({}), '2028-02-29')?.text).toBe('Il faut rentrer.');
});

test.each([
  ['sans la base des livres', null],
  ['une base sans liste', open({ 'links/quotes': null })],
  ['un jour sans parole', open({ 'links/quotes': {} })],
  ['un livre qui n’est pas là', open({ 'book/lettre': null })],
  ['un chapitre qui n’est pas là', open({ 'book/lettre/1.1': null })],
  ['un passage plus long que l’alinéa', open({ 'book/lettre/1.1': { lines: ['Court.'] } })],
])('%s : rien', (_, library) => {
  expect(readDailyQuote(library, '2026-12-25')).toBeNull();
});
