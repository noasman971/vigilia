import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildBook, type BookRecipe } from '../../src/books/build-book.ts';
import { saveBook } from '../../src/books/save-book.ts';
import { resolveContentPaths } from '../../src/paths.ts';
import { splitBook } from '../../src/books/split-book.ts';
import { answerPage, PLAN } from './fake-book.ts';

const DATE = '2026-12-29';
const RECIPE: BookRecipe = {
  source: 'livre-bateau',
  id: 'bateau',
  pages: [{ page: 'Le Bateau/Texte entier', start: 'DEBUT' }],
  digest: '',
  about: {
    title: 'Le Bateau',
    author: 'Un marin',
    translator: null,
    edition: 'Le Port, 1890',
    url: 'https://fr.wikisource.org/wiki/Le_Bateau',
    histories: [],
    leftOut: [],
  },
  split: (blocks) => splitBook(blocks, PLAN),
};

function prepareRepository() {
  const root = mkdtempSync(join(tmpdir(), 'vigilia-livres-'));
  const paths = resolveContentPaths(root);
  mkdirSync(paths.sourcesDirectory, { recursive: true });
  const sheet = join(paths.sourcesDirectory, 'livre-bateau.json');
  writeFileSync(sheet, '{\n  "id": "livre-bateau",\n  "edition": "à écrire",\n  "note": "x"\n}\n');
  return { root, paths, sheet, texts: join(paths.privateLibraryTexts, 'livre-bateau', 'bateau.json') };
}

describe('livre écrit dans la bibliothèque', () => {
  it('écrit ses documents hors du dépôt, et ses nombres dans sa fiche', () => {
    const { paths, sheet, texts } = prepareRepository();
    const book = buildBook([answerPage()], RECIPE, DATE);
    saveBook(paths, { ...RECIPE, digest: book.digest }, book, DATE);
    expect(JSON.parse(readFileSync(texts, 'utf8'))).toEqual({
      documents: book.documents,
      parts: book.parts,
    });
    expect(readFileSync(sheet, 'utf8')).toContain(
      '"edition": "Le Port, 1890 ; 4 chapitres, relevé du 29 décembre 2026, texte sha256:',
    );
  });

  it('un texte changé depuis son contrôle n’entre pas : il se compare d’abord', () => {
    const { root, paths, sheet, texts } = prepareRepository();
    const before = readFileSync(sheet, 'utf8');
    const book = buildBook([answerPage()], RECIPE, DATE);
    expect(() => saveBook(paths, { ...RECIPE, digest: 'a'.repeat(64) }, book, DATE)).toThrow(
      'Le Bateau : ce n’est plus le texte contrôlé.',
    );
    expect(existsSync(texts)).toBe(false);
    expect(readFileSync(sheet, 'utf8')).toBe(before);
    expect(existsSync(join(root, '.cache', 'livres', 'bateau.json'))).toBe(true);
  });
});
