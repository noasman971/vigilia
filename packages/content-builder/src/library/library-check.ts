/** Contrôle des Bibles du propriétaire : la base finie est relue et comparée aux sources, verset par verset. */
import type { DatabaseSync } from 'node:sqlite';
import * as z from 'zod';
import { PARAGRAPH_MARK, removeParagraphMark, type SourceBook } from './bible-sources.ts';
import { hasGluedWords, separateGluedWords } from './glued-words.ts';
import type { CatalogueBible } from './library-catalogue.ts';

/** Bibles à relire, et les livres dont elles viennent. */
export type CheckedBibles = {
  readonly bibles: readonly CatalogueBible[];
  readonly books: readonly SourceBook[];
};

/** Comptes d'une Bible, égaux dans la source et dans la base. */
export type BibleCounts = {
  readonly id: string;
  readonly books: number;
  readonly chapters: number;
  readonly verses: number;
  /** Caractères de la source ; `stored - cuts + marks + spaces`. */
  readonly sourceCharacters: number;
  readonly storedCharacters: number;
  /** Signes d'alinéa ôtés. */
  readonly marks: number;
  /** Espaces ôtées autour d'eux. */
  readonly spaces: number;
  /** Blancs remis entre deux mots que la source a collés. */
  readonly cuts: number;
  /** Versets où deux mots se touchent encore, gardés tels quels : « ac 16,8 ». */
  readonly glued: readonly string[];
};

type CharacterCounts = Pick<
  BibleCounts,
  'sourceCharacters' | 'storedCharacters' | 'marks' | 'spaces' | 'cuts'
>;

const verseRowsSchema = z.array(z.object({ verse: z.number(), text: z.string() }));
const totalsSchema = z.object({ books: z.number(), chapters: z.number(), verses: z.number() });

const countCharacters = (text: string) => [...text].length;
const countMatches = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0;
const countSpaces = (text: string) => countMatches(text, /\s/g);
const removeSpaces = (text: string) => text.replace(/\s/g, '');

function checkChapterNumbers(book: SourceBook, bible: CatalogueBible): number {
  const chapters = Object.keys(book.texts[bible.sourceKey]).map(Number);
  const expected = book.chapterCounts[bible.sourceKey];
  if (chapters.length !== expected || chapters.some((chapter, index) => chapter !== index + 1)) {
    throw new Error(`${bible.id}, ${book.id} : ${chapters.length} chapitres, ${expected} annoncés.`);
  }
  return chapters.length;
}

/** Chapitre à contrôler : « gn 1 », dans une Bible. */
type CheckedChapter = { readonly bible: CatalogueBible; readonly place: string };

/** Compare un chapitre de la base à sa source, et rend ses caractères. */
function checkChapter(
  source: Readonly<Record<string, string>>,
  rows: z.infer<typeof verseRowsSchema>,
  { bible, place }: CheckedChapter,
): CharacterCounts {
  const where = `${bible.id}, ${place}`;
  if (rows.map(({ verse }) => verse).join() !== Object.keys(source).join()) {
    throw new Error(`${where} : versets différents de la source.`);
  }
  const counts = { sourceCharacters: 0, storedCharacters: 0, marks: 0, spaces: 0, cuts: 0 };
  for (const { verse, text } of rows) {
    const original = source[verse] ?? '';
    if (text.trim() === '' || text !== text.trim())
      throw new Error(`${where}, ${verse} : texte vide ou espacé.`);
    if (removeSpaces(text) !== removeSpaces(original).replaceAll(PARAGRAPH_MARK, '')) {
      throw new Error(`${where}, ${verse} : texte différent de la source.`);
    }
    const unmarked = removeParagraphMark(original);
    if (text !== separateGluedWords(unmarked, bible.sourceKey, `${place},${verse}`)) {
      throw new Error(`${where}, ${verse} : blancs différents de ceux de la source.`);
    }
    counts.sourceCharacters += countCharacters(original);
    counts.storedCharacters += countCharacters(text);
    counts.marks += countMatches(original, /¶/g);
    const spacesLeft = countSpaces(unmarked);
    counts.spaces += countSpaces(original) - spacesLeft;
    counts.cuts += countSpaces(text) - spacesLeft;
  }
  return counts;
}

function checkBible(
  database: DatabaseSync,
  bible: CatalogueBible,
  books: readonly SourceBook[],
): BibleCounts {
  const readChapter = database.prepare(
    'SELECT verse, text FROM verses WHERE bible = ? AND book = ? AND chapter = ? ORDER BY verse',
  );
  const characters = { sourceCharacters: 0, storedCharacters: 0, marks: 0, spaces: 0, cuts: 0 };
  const counts = { chapters: 0, verses: 0, ...characters };
  const glued: string[] = [];
  for (const book of books) {
    counts.chapters += checkChapterNumbers(book, bible);
    for (const [chapter, source] of Object.entries(book.texts[bible.sourceKey])) {
      const rows = verseRowsSchema.parse(readChapter.all(bible.id, book.id, Number(chapter)));
      const chapterCounts = checkChapter(source, rows, { bible, place: `${book.id} ${chapter}` });
      counts.verses += rows.length;
      counts.sourceCharacters += chapterCounts.sourceCharacters;
      counts.storedCharacters += chapterCounts.storedCharacters;
      counts.marks += chapterCounts.marks;
      counts.spaces += chapterCounts.spaces;
      counts.cuts += chapterCounts.cuts;
      const gluedRows = rows.filter(({ text }) => hasGluedWords(text));
      glued.push(...gluedRows.map(({ verse }) => `${book.id} ${chapter},${verse}`));
    }
  }
  if (counts.sourceCharacters !== counts.storedCharacters - counts.cuts + counts.marks + counts.spaces) {
    throw new Error(`${bible.id} : des caractères de la source manquent.`);
  }
  return { id: bible.id, books: books.length, ...counts, glued };
}

/**
 * Contrôle la base contre ses sources.
 * @returns Les comptes de chaque Bible.
 * @throws Au premier verset absent, vide ou changé.
 */
export function checkLibrary(database: DatabaseSync, { bibles, books }: CheckedBibles): BibleCounts[] {
  const readTotals = database.prepare(
    `SELECT COUNT(DISTINCT book) AS books, COUNT(DISTINCT book || ' ' || chapter) AS chapters,
      COUNT(*) AS verses FROM verses WHERE bible = ?`,
  );
  return bibles.map((bible) => {
    const counts = checkBible(database, bible, books);
    // Rien de plus que la source : les totaux de la base sont ceux des chapitres relus.
    const totals = totalsSchema.parse(readTotals.get(bible.id));
    if (
      totals.books !== counts.books ||
      totals.chapters !== counts.chapters ||
      totals.verses !== counts.verses
    ) {
      throw new Error(`${bible.id} : la base a d'autres livres, chapitres ou versets que la source.`);
    }
    return counts;
  });
}
