// Les vraies bibliothèques, ouvertes par le code de l'app. Ni la CI ni un clone n'ont la privée : chaque version absente se
// saute, en le disant. Aucun texte n'est cité, même dans un échec : des nombres et des places seulement.
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Book, Library } from '../../src/library/library-types.ts';
import { createOpenLibrary } from '../../src/library/open-library.ts';
import { convertPsalmNumber } from '../../src/library/psalm-numbers.ts';
import { createNodeConnection } from '../../test/node-connection.ts';

const BOOK_COUNT = 73;
const CHAPTER_COUNT = 1334;
const PSALMS = Array.from({ length: 150 }, (_, index) => index + 1);

/** Chapitres comptés autrement que dans la Vulgate : l'hébreu a quatre chapitres à Joël, trois à Malachie. */
const HEBREW_CHAPTERS: Readonly<Record<string, number>> = { jl: 4, ml: 3 };

/** Chapitres qui suivent. */
const range = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

describe.each([
  ['privée', 'private/bibliotheque.sqlite', 'npm run contenu:bibliotheque -- --prive', 6],
  ['publique', 'build/bibliotheque.sqlite', 'npm run contenu:bibliotheque', null],
] as const)('bibliothèque %s', (label, file, command, expectedBibles) => {
  const path = fileURLToPath(new URL(`../../../../content/${file}`, import.meta.url));
  const isMissing = !existsSync(path);
  if (isMissing) console.warn(`Bibliothèque ${label} absente (${command}) : tests sautés.`);

  describe.skipIf(isMissing)('ouverte', () => {
    let library: Library;
    beforeAll(() => {
      library = createOpenLibrary(createNodeConnection(new DatabaseSync(path, { readOnly: true })), file);
    });
    afterAll(() => library.close());

    const countChapters = (bible: string, { id, chapterCount }: Book) =>
      (bible === 'crampon' ? HEBREW_CHAPTERS[id] : undefined) ?? chapterCount;

    test('ses Bibles et ses livres', () => {
      if (expectedBibles !== null) expect(library.bibles).toHaveLength(expectedBibles);
      if (library.bibles.length > 0) expect(library.books).toHaveLength(BOOK_COUNT);
      const total = library.books.reduce((sum, { chapterCount }) => sum + chapterCount, 0);
      expect(total).toBe(library.books.length === 0 ? 0 : CHAPTER_COUNT);
    });

    test(
      'chaque chapitre de chaque Bible s’ouvre, ses versets se suivent, aucun n’est vide',
      { timeout: 60_000 },
      () => {
        const faults: string[] = [];
        for (const { id: bible } of library.bibles) {
          for (const book of library.books) {
            for (const chapter of range(countChapters(bible, book))) {
              const verses = library.readChapter(bible, book.id, chapter);
              const place = `${bible} ${book.id} ${chapter}`;
              if (verses.length === 0) faults.push(`${place} : aucun verset`);
              verses.forEach(({ number, text }, index) => {
                const previous = verses[index - 1]?.number ?? 0;
                if (number <= previous) faults.push(`${place}, ${number} : rang`);
                if (text.trim() === '' || text !== text.trim()) faults.push(`${place}, ${number} : blancs`);
              });
            }
            if (library.readChapter(bible, book.id, countChapters(bible, book) + 1).length > 0) {
              faults.push(`${bible} ${book.id} : un chapitre de trop`);
            }
          }
        }
        expect(faults).toEqual([]);
      },
    );

    test('les 150 psaumes, dans la numérotation que la Bible annonce', () => {
      const countVerses = (bible: string, psalm: number) => library.readChapter(bible, 'ps', psalm).length;
      for (const { id, psalmNumbering } of library.bibles) {
        for (const psalm of PSALMS) expect(countVerses(id, psalm), `${id} ${psalm}`).toBeGreaterThan(0);
        // Beati immaculati, le plus long : 176 versets ; Laudate Dominum omnes gentes, le plus court : deux.
        const own = (vulgate: number) => convertPsalmNumber(vulgate, 'vulgate', psalmNumbering);
        expect(countVerses(id, own(118))).toBe(176);
        expect(countVerses(id, own(116))).toBe(2);
      }
    });

    test('la table des numéros mène au même psaume : ses versets sont aussi nombreux des deux côtés', ({
      skip,
    }) => {
      const ids = library.bibles.map(({ id }) => id);
      skip(!ids.includes('vulgate') || !ids.includes('crampon'), 'Il faut la Vulgate et la Crampon.');
      const isSame = (psalm: number, other: number) =>
        library.readChapter('vulgate', 'ps', psalm).length ===
        library.readChapter('crampon', 'ps', other).length;
      const convert = (psalm: number) => convertPsalmNumber(psalm, 'vulgate', 'hebrew');
      // Le reste : psaumes coupés ou réunis, et quelques versets coupés autrement. Sans la table : quinze.
      expect(PSALMS.filter((psalm) => isSame(psalm, convert(psalm))).length).toBeGreaterThanOrEqual(137);
      expect(PSALMS.filter((psalm) => isSame(psalm, psalm)).length).toBeLessThan(20);
    });
  });
});
