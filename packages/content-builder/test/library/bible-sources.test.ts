// Lecture des Bibles et versets mis en base : rien ne se perd, le signe d'alinéa passe dans sa colonne.
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { listVerses, readSourceBooks, type SourceBook } from '../../src/library/bible-sources.ts';
import { CATALOGUE_BIBLES } from '../../src/library/library-catalogue.ts';
import {
  makeBook,
  makeBooks,
  makeTemporaryDirectory,
  writeBibles,
  writeJson,
  type BibleTexts,
} from './library-fixtures.ts';

let directory: string;

beforeEach(() => void (directory = makeTemporaryDirectory()));
afterEach(() => rmSync(directory, { recursive: true, force: true }));

describe('readSourceBooks', () => {
  test('sans les fichiers, rien : le poste n’a pas les Bibles', () => {
    expect(readSourceBooks(directory)).toBeNull();
    expect(readSourceBooks(join(directory, 'absent'))).toBeNull();
  });

  test('rend chaque livre, dans l’ordre de livres.json, avec ses quatre textes', () => {
    const books = makeBooks();
    writeBibles(directory, books);
    const read = readSourceBooks(directory);
    expect(read?.map(({ id, texts }) => ({ id, texts }))).toEqual(
      books.map(({ id, texts }) => ({ id, texts })),
    );
    // Tours suit les chapitres de Fillion.
    expect(read?.[0]?.chapterCounts).toEqual({ v: 2, f: 2, r: 2, c: 2 });
  });

  test('un livre annoncé et absent de son fichier est nommé', () => {
    writeBibles(directory, makeBooks());
    writeJson(join(directory, 'b1.json'), { jb: makeBook('jb').texts });
    expect(() => readSourceBooks(directory)).toThrow('Livre « 1m » absent de b1.json.');
  });

  test.each([
    ['un numéro de verset qui n’en est pas un', { ...makeBook('gn').texts, c: { 1: { titre: 'a' } } }],
    ['un verset qui n’est pas un texte', { ...makeBook('gn').texts, c: { 1: { 1: 12 } } }],
    ['une Bible manquante', { v: {}, f: {}, r: {} }],
  ])('refuse %s', (_label, texts) => {
    writeBibles(directory, [makeBook('gn')]);
    writeJson(join(directory, 'b0.json'), { gn: texts });
    expect(() => readSourceBooks(directory)).toThrow();
  });
});

describe('listVerses', () => {
  const EMPTY: BibleTexts = { v: {}, f: {}, r: {}, c: {} };

  /** Versets d'un livre dans une Bible, « numéro : texte », suivis de « / » si un alinéa finit là. */
  function describeVerses(bibleId: string, book: string, texts: Partial<BibleTexts>): string[] {
    const bible = CATALOGUE_BIBLES.find(({ id }) => id === bibleId);
    if (bible === undefined) throw new Error(`Bible inconnue : ${bibleId}`);
    const source: SourceBook = {
      ...makeBook(book),
      chapterCounts: { v: 1, f: 1, r: 1, c: 1 },
      texts: { ...EMPTY, ...texts },
    };
    return listVerses(source, bible).map(
      ({ chapter, verse, text, endsParagraph }) => `${chapter},${verse} ${text}${endsParagraph ? ' /' : ''}`,
    );
  }

  const LATIN = { 1: { 1: 'versus un. ¶', 2: 'versus ¶ deux', 3: 'versus trois' } };
  const FRENCH = { 1: { 1: 'verset un', 2: 'verset deux', 3: 'verset trois' } };

  test('le signe d’alinéa de la Vulgate devient une marque ; les mots ne se touchent jamais', () => {
    expect(describeVerses('vulgate', 'gn', { v: LATIN })).toEqual([
      '1,1 versus un. /',
      '1,2 versus deux /',
      '1,3 versus trois',
    ]);
    expect(describeVerses('vulgate', 'gn', { v: { 1: { 1: 'un¶deux' } } })).toEqual(['1,1 un deux /']);
  });

  test('les autres Bibles prennent les alinéas du latin si le chapitre a les mêmes versets', () => {
    expect(describeVerses('fillion', 'gn', { v: LATIN, f: FRENCH })).toEqual([
      '1,1 verset un /',
      '1,2 verset deux /',
      '1,3 verset trois',
    ]);
  });

  test('un chapitre coupé autrement n’en prend aucun : ils tomberaient au mauvais verset', () => {
    const shorter = { 1: { 1: 'verset un', 2: 'verset deux' } };
    const shifted = { 1: { 1: 'verset un', 2: 'verset deux', 4: 'verset quatre' } };
    for (const texts of [shorter, shifted]) {
      expect(describeVerses('fillion', 'gn', { v: LATIN, f: texts }).join()).not.toContain('/');
    }
    expect(describeVerses('fillion', 'gn', { f: FRENCH }).join()).not.toContain('/');
  });

  test('un psaume aux numéros de l’hébreu n’est pas le même psaume : pas d’alinéa', () => {
    expect(describeVerses('crampon', 'ps', { v: LATIN, c: FRENCH }).join()).not.toContain('/');
    expect(describeVerses('fillion', 'ps', { v: LATIN, f: FRENCH }).join()).toContain('/');
    expect(describeVerses('crampon', 'gn', { v: LATIN, c: FRENCH }).join()).toContain('/');
  });

  test('versets et chapitres dans l’ordre des nombres, dix après neuf', () => {
    const verses = Object.fromEntries([10, 2, 1, 9].map((verse) => [verse, `verset ${verse}`]));
    expect(describeVerses('tours', 'gn', { r: { 10: verses, 9: verses } })).toEqual(
      [9, 10].flatMap((chapter) => [1, 2, 9, 10].map((verse) => `${chapter},${verse} verset ${verse}`)),
    );
  });
});
