// La base finie est relue contre ses sources : aucun verset perdu, aucun mot changé, aucun blanc sans raison. Chaque
// essai abîme une base juste, puis demande au contrôle de le voir.
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { readSourceBooks } from '../../src/library/bible-sources.ts';
import { CATALOGUE_BIBLES } from '../../src/library/library-catalogue.ts';
import { checkLibrary, type BibleCounts, type CheckedBibles } from '../../src/library/library-check.ts';
import {
  insertBibles,
  insertBooks,
  insertDocuments,
  insertVerses,
  writeLibraryFile,
} from '../../src/library/library-database.ts';
import { readBibleBooks } from '../../src/library/library-files.ts';
import { readOwnerTexts } from '../../src/library/owner-texts.ts';
import {
  makeBook,
  makeBooks,
  makeTemporaryDirectory,
  withText,
  writeBibles,
  type FantasyBook,
} from './library-fixtures.ts';

let directory: string;

beforeAll(() => void (directory = makeTemporaryDirectory()));
afterAll(() => rmSync(directory, { recursive: true, force: true }));

/** Bibles du propriétaire, lues dans des fichiers de fantaisie. */
function readContent(books: readonly FantasyBook[] = makeBooks()): CheckedBibles {
  writeBibles(join(directory, 'bibles'), books);
  return { bibles: CATALOGUE_BIBLES, books: readSourceBooks(join(directory, 'bibles')) ?? [] };
}

/** Écrit les Bibles que `readContent` a posées, comme l'assemblage. */
function writeContent(path: string, runCheck: (database: DatabaseSync) => void, documents = {}): void {
  const { files } = readOwnerTexts({ directory, givenBibles: new Set(), report: () => undefined });
  writeLibraryFile({
    path,
    kind: 'private',
    pageSize: 4096,
    fill: (database) => {
      insertBibles(
        database,
        CATALOGUE_BIBLES.map((bible) => ({ ...bible, rightsStatus: 'a_clarifier' })),
      );
      insertBooks(database, readBibleBooks());
      const own = [...files.values()].flat();
      insertVerses(
        database,
        own.flatMap(({ verses }) => (verses === undefined ? [] : [verses])),
      );
      insertDocuments(database, Object.entries(documents));
    },
    check: runCheck,
  });
}

/** Écrit la base, l'abîme, puis la contrôle. */
function check(content: CheckedBibles, alter: (database: DatabaseSync) => void = () => undefined) {
  let counts: BibleCounts[] = [];
  writeContent(join(directory, 'essai.sqlite'), (database) => {
    alter(database);
    counts = checkLibrary(database, content);
  });
  return counts;
}

describe('base juste', () => {
  test('les comptes de chaque Bible sont ceux de ses sources', () => {
    const counts = check(readContent());
    expect(counts.map(({ id }) => id)).toEqual(['fillion', 'vulgate', 'tours', 'crampon']);
    for (const bible of counts) {
      expect(bible).toMatchObject({
        books: 10,
        chapters: 12,
        verses: 35,
        cuts: 0,
        marks: 0,
        spaces: 0,
        glued: [],
      });
      expect(bible.storedCharacters).toBe(bible.sourceCharacters);
    }
  });

  test('ce que la mise en base ôte et remet est compté, et les mots encore collés sont nommés', () => {
    const [genesis = makeBook('gn'), ...others] = makeBooks();
    const marked = withText(genesis, 'v', {
      1: { 1: 'AlephVerset un. ¶', 2: 'verset deux', 3: ' verset trois ' },
      2: { 1: 'motCollé' },
    });
    const [, vulgate] = check(readContent([marked, ...others]));
    // Une espace avant le signe d'alinéa, deux autour du verset 3 ; un blanc remis après l'étiquette.
    expect(vulgate).toMatchObject({ marks: 1, spaces: 3, cuts: 1, glued: ['gn 2,1'] });
  });
});

describe('base abîmée', () => {
  const VERSE = "WHERE bible = 'tours' AND book = 'mt' AND chapter = 1 AND verse = 2";
  const setText = (value: string) => `UPDATE verses SET text = ${value} ${VERSE}`;

  test.each([
    ['un mot changé', setText("replace(text, 'verset', 'Verset')"), /tours, mt 1, 2 : texte différent/],
    ['une lettre ôtée', setText('substr(text, 2)'), /tours, mt 1, 2 : texte différent/],
    ['un signe ajouté', setText("text || '.'"), /tours, mt 1, 2 : texte différent/],
    ['un verset vide', setText("''"), /tours, mt 1, 2 : texte vide/],
    ['une espace au bout', setText("text || ' '"), /tours, mt 1, 2 : texte vide ou espacé/],
    ['une espace dans un mot', setText("replace(text, 'verset', 'ver set')"), /tours, mt 1, 2 : blancs/],
    // Autant d'espaces qu'avant, à une autre place : les comptes seuls ne le verraient pas.
    ['une espace déplacée', setText("replace(text, 'verset 2', 'verse t2')"), /tours, mt 1, 2 : blancs/],
    ['un verset perdu', `DELETE FROM verses ${VERSE}`, /tours, mt 1 : versets différents/],
    ['un verset en trop', "INSERT INTO verses VALUES ('tours', 'mt', 1, 3, 'a', 0)", /tours, mt 1 : versets/],
    [
      'un chapitre en trop',
      "INSERT INTO verses VALUES ('tours', 'mt', 2, 1, 'a', 0)",
      /tours : la base a d'autres/,
    ],
    [
      'un livre en trop',
      `INSERT INTO books VALUES ('xx', 99, 'x', 'x', 'law', 1);
       INSERT INTO verses VALUES ('tours', 'xx', 1, 1, 'a', 0)`,
      /tours : la base a d'autres/,
    ],
    [
      'deux versets échangés',
      `UPDATE verses SET verse = 9 ${VERSE};
       UPDATE verses SET verse = 2 WHERE bible = 'tours' AND book = 'mt' AND verse = 1;
       UPDATE verses SET verse = 1 WHERE bible = 'tours' AND book = 'mt' AND verse = 9`,
      /tours, mt 1, 1 : texte différent/,
    ],
    [
      'le texte d’une autre Bible',
      `UPDATE verses SET text = (SELECT text FROM verses AS other WHERE other.bible = 'fillion'
        AND other.book = 'mt' AND other.verse = 2) ${VERSE}`,
      /tours, mt 1, 2 : texte différent/,
    ],
  ])('%s se voit', (_label, sql, message) => {
    expect(() => check(readContent(), (database) => database.exec(sql))).toThrow(message);
  });

  test('refusée, elle ne remplace pas l’ancienne, et ne laisse aucun fichier', () => {
    const path = join(directory, 'gardee.sqlite');
    readContent();
    writeContent(path, () => undefined);
    const before = readFileSync(path);
    const refuse = () => {
      throw new Error('contrôle refusé');
    };
    expect(() => writeContent(path, refuse, { rosary: {} })).toThrow('contrôle refusé');
    expect(readFileSync(path).equals(before)).toBe(true);
    expect(existsSync(`${path}.tmp`)).toBe(false);
  });

  test('les restes d’une construction interrompue ne gênent pas la suivante', () => {
    const path = join(directory, 'reprise.sqlite');
    const content = readContent();
    // Comme si l'ordinateur s'était arrêté : un fichier provisoire, déjà plein de tables.
    writeContent(`${path}.tmp`, () => undefined);
    writeContent(path, (database) => void checkLibrary(database, content));
    expect(existsSync(`${path}.tmp`)).toBe(false);
  });
});

describe('source fautive', () => {
  test('un trou dans les chapitres est refusé', () => {
    const [genesis = makeBook('gn'), ...others] = makeBooks();
    const holed = withText(genesis, 'c', { 1: { 1: 'verset 1' }, 3: { 1: 'verset 1' } });
    expect(() => check(readContent([holed, ...others]))).toThrow(/crampon, gn : 2 chapitres/);
  });

  test('moins de chapitres qu’annoncé est refusé', () => {
    const content = readContent();
    const books = content.books.map((book) => ({ ...book, chapterCounts: { ...book.chapterCounts, r: 5 } }));
    expect(() => check({ ...content, books })).toThrow(/tours, gn : 2 chapitres, 5 annoncés/);
  });
});
