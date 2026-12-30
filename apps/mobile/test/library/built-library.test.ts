// Du constructeur à l'app : ce que l'un écrit, l'autre l'ouvre et le rend. Sur des sources de fantaisie, sans les Bibles ;
// avec les vraies, c'est test-content/library/library.test.ts.
import { rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, test } from 'vitest';
import {
  createLibraryRepository,
  makeBooks,
  writeFolderBible,
  writePrivateTexts,
} from '../../../../packages/content-builder/test/library/library-fixtures.ts';
import { assembleLibrary } from '../../../../packages/content-builder/src/library/library-assembly.ts';
import { CATALOGUE_BIBLES } from '../../../../packages/content-builder/src/library/library-catalogue.ts';
import type { Library } from '../../src/library/library-types.ts';
import { createOpenLibrary } from '../../src/library/open-library.ts';
import { createNodeConnection } from '../node-connection.ts';

let paths: ReturnType<typeof createLibraryRepository>;
let library: Library | null = null;

beforeEach(() => void (paths = createLibraryRepository()));
afterEach(() => {
  library?.close();
  library = null;
  rmSync(paths.repositoryRoot, { recursive: true, force: true });
});

/** Construit la bibliothèque, et l'ouvre comme le téléphone. */
function buildAndOpen(kind: 'public' | 'private'): Library {
  const { library: path } = assembleLibrary({ paths, kind, report: () => undefined });
  library = createOpenLibrary(createNodeConnection(new DatabaseSync(path, { readOnly: true })), 'construite');
  return library;
}

test('avec tous les textes : les Bibles, leurs livres rangés, chaque chapitre et le chapelet', () => {
  writePrivateTexts(paths);
  const { bibles, books, readChapter, rosary } = buildAndOpen('private');
  expect(bibles).toMatchObject(
    CATALOGUE_BIBLES.map(({ id, name, detail, language, psalmNumbering }) => ({
      ...{ id, name, detail, language, psalmNumbering },
    })),
  );
  // Un verset partagé cite l'édition et Scriptura, ou la licence ; la Vulgate n'a pas de mention à porter.
  expect(bibles.map(({ id, credit }) => [id, /Scriptura|CC BY-SA/u.test(credit)])).toEqual([
    ['fillion', true],
    ['vulgate', false],
    ['tours', true],
    ['crampon', true],
  ]);
  expect(new Set(books.map(({ section }) => section)).size).toBeGreaterThan(5);
  for (const { id: bible } of bibles) {
    // Les sources de fantaisie n'ont que dix livres.
    for (const { id: book, texts } of makeBooks()) {
      for (let chapter = 1; chapter <= Object.keys(texts.v).length; chapter += 1) {
        const verses = readChapter(bible, book, chapter);
        expect(
          verses.map(({ number }) => number),
          `${bible} ${book} ${chapter}`,
        ).toEqual(verses.map((_, index) => index + 1));
        expect(verses.length).toBeGreaterThan(0);
      }
    }
  }
  expect(rosary?.mysteries.glorious).toHaveLength(5);
  expect(rosary?.mysteries.glorious[2]?.meditation).toHaveLength(2);
  expect(rosary?.prayers.litany.paragraphs[0]?.map(({ strong }) => strong)).toEqual([false, true]);
});

test('version publique d’un clone sans les textes : vide, et elle s’ouvre', () => {
  expect(buildAndOpen('public')).toMatchObject({ bibles: [], books: [], rosary: null });
});

test('version publique : seule la Bible que sa fiche autorise, et pas le chapelet', () => {
  writePrivateTexts(paths);
  writeFolderBible(paths, 'glaire', 5, 'licence_ouverte');
  writeFolderBible(paths, 'tours', 3, 'a_clarifier');
  const { bibles, rosary, readChapter } = buildAndOpen('public');
  expect(bibles.map(({ id }) => id)).toEqual(['glaire']);
  expect(rosary).toBeNull();
  expect(readChapter('fillion', 'gn', 1)).toEqual([]);
  expect(readChapter('tours', 'gn', 1)).toEqual([]);
  expect(readChapter('glaire', 'gn', 1).length).toBeGreaterThan(0);
});
