/**
 * Ce qui peut se lire dans l'onglet Bible : les Bibles de la bibliothèque et, sans elles, le psautier latin de la base
 * de contenu. Pur : les deux bases arrivent ouvertes.
 */
import type { TextLookup } from '@vigilia/content-reader';
import type { Piece } from '@vigilia/text-markup';
import type { Bible, BibleId, BibleVerse, Book, BookId, Library } from '../../library/library-types.ts';
import { PSALM_COUNT, readPsalm, readPsalmSources } from './psalter.ts';

/** Verset à lire. */
export type ReadVerse = BibleVerse & {
  /** Pièces du psautier latin, numéro et signes compris. Sans elles : le numéro, puis `text`. */
  readonly pieces?: readonly Piece[];
  /** Ce que dit le lecteur d'écran, s'il ne dit pas `text`. */
  readonly spoken?: string;
};

/** Chapitre à chercher, sans ce qui le met en page. */
export type ChapterTexts = {
  readonly chapter: number;
  /** Numéros des versets, dans l'ordre. */
  readonly verses: readonly number[];
  /** Leurs textes, un par ligne. */
  readonly lines: string;
};

/** Une Bible ouverte : ses livres, ses chapitres, à ses propres numéros. */
export type Reading = {
  readonly bible: Bible;
  readonly books: readonly Book[];
  /** Nombre de chapitres d'un livre dans cette Bible ; 0 si elle ne l'a pas. */
  countChapters(book: BookId): number;
  /** Versets d'un chapitre, dans l'ordre ; vide s'il manque ou s'il ne se lit pas. */
  readChapter(book: BookId, chapter: number): readonly ReadVerse[];
  /** Tout un livre d'un coup, pour y chercher des mots ; vide s'il manque. */
  readTexts(book: BookId): readonly ChapterTexts[];
};

/** Bibles que l'app peut ouvrir. */
export type Shelf = {
  /** Bibles à choisir : celles de la bibliothèque, ou le psautier latin seul. */
  readonly offered: readonly [Reading, ...Reading[]];
  /** Toutes, psautier latin compris : une marque a pu y être posée. */
  readonly all: readonly Reading[];
  find(bible: BibleId | null): Reading | null;
};

/** Psautier latin de la base de contenu : il n'est pas une Bible de la bibliothèque. */
export const PSALTER_ID: BibleId = 'psalter';
export const PSALMS: BookId = 'ps';
const VULGATE_ID: BibleId = 'vulgate';
/** Bible ouverte tant que le lecteur n'a pas choisi. */
const FIRST_CHOICE_ID: BibleId = 'fillion';

const PSALTER: Bible = {
  id: PSALTER_ID,
  name: 'Psautier latin',
  detail: 'Latin, le psautier de l’office.',
  language: 'la',
  psalmNumbering: 'vulgate',
  credit: '',
};

const PSALTER_BOOK: Book = {
  id: PSALMS,
  name: 'Psaumes',
  latinName: 'Psalmi',
  section: 'wisdom',
  chapterCount: PSALM_COUNT,
};

const isPsalm = (book: BookId, chapter: number) => book === PSALMS && chapter >= 1 && chapter <= PSALM_COUNT;

/** Un texte sur une seule ligne. */
const toLine = (text: string) => text.replaceAll('\n', ' ');

const createPsalterReading = (texts: TextLookup): Reading => ({
  bible: PSALTER,
  books: [PSALTER_BOOK],
  countChapters: (book) => (book === PSALMS ? PSALM_COUNT : 0),
  readChapter: (book, chapter) => (isPsalm(book, chapter) ? readPsalm(texts, chapter) : []),
  readTexts: (book) => {
    if (book !== PSALMS) return [];
    return Array.from({ length: PSALM_COUNT }, (_, index) => {
      const sources = readPsalmSources(texts, index + 1);
      return {
        chapter: index + 1,
        verses: sources.map(({ number }) => number),
        lines: sources.map(({ text }) => toLine(text)).join('\n'),
      };
    });
  },
});

const COUNT_SQL = `SELECT MAX(chapter) AS chapters FROM verses WHERE bible = ? AND book = ?`;
/** Une ligne par chapitre, et non par verset : deux fois plus rapide (mesuré le 1er janvier 2027). */
const TEXTS_SQL = `SELECT chapter, group_concat(verse, ' ' ORDER BY verse) AS verses,
  group_concat(replace(text, char(10), ' '), char(10) ORDER BY verse) AS lines
  FROM verses WHERE bible = ? AND book = ? GROUP BY chapter ORDER BY chapter`;

/** Un chapitre illisible n'arrête pas l'app : la page dit qu'il ne s'ouvre pas. */
function attempt<Value>(read: () => Value, fallback: Value): Value {
  try {
    return read();
  } catch (error) {
    console.warn('Bible illisible.', error);
    return fallback;
  }
}

/** Alinéas de l'édition latine : les Bibles françaises n'en marquent pas. */
type ParagraphSource = (book: BookId, chapter: number) => readonly BibleVerse[];

const lastNumber = (verses: readonly BibleVerse[]): number | undefined => verses.at(-1)?.number;

function borrowParagraphs(
  verses: readonly BibleVerse[],
  latin: readonly BibleVerse[],
): readonly BibleVerse[] {
  // Un chapitre coupé autrement mettrait l'alinéa au mauvais verset.
  if (lastNumber(verses) !== lastNumber(latin)) return verses;
  const ends = new Set(latin.filter(({ endsParagraph }) => endsParagraph).map(({ number }) => number));
  return ends.size === 0
    ? verses
    : verses.map((verse) => ({ ...verse, endsParagraph: ends.has(verse.number) }));
}

function createLibraryReading(library: Library, bible: Bible, readLatin: ParagraphSource | null): Reading {
  const counts = new Map<BookId, number>();
  // La bibliothèque rend le même tableau tant qu'elle garde le chapitre : la page ne se refait pas pour rien.
  const shown = new WeakMap<readonly BibleVerse[], readonly ReadVerse[]>();
  const countChapters = (book: BookId): number => {
    const known = counts.get(book);
    if (known !== undefined) return known;
    const [row] = attempt(() => library.rows.all(COUNT_SQL, bible.id, book), []);
    const count = Number(row?.chapters ?? 0);
    counts.set(book, count);
    return count;
  };
  return {
    bible,
    books: library.books,
    countChapters,
    readChapter: (book, chapter) =>
      attempt(() => {
        const verses = library.readChapter(bible.id, book, chapter);
        const kept = shown.get(verses);
        if (kept !== undefined) return kept;
        const isMarked = verses.some(({ endsParagraph }) => endsParagraph);
        const ready =
          isMarked || readLatin === null ? verses : borrowParagraphs(verses, readLatin(book, chapter));
        shown.set(verses, ready);
        return ready;
      }, []),
    readTexts: (book) =>
      library.rows.all(TEXTS_SQL, bible.id, book).map((row) => ({
        chapter: Number(row.chapter),
        verses: String(row.verses).split(' ').map(Number),
        lines: String(row.lines),
      })),
  };
}

function listLibraryReadings(library: Library): readonly Reading[] {
  const hasLatin = library.bibles.some(({ id }) => id === VULGATE_ID);
  const readLatin: ParagraphSource = (book, chapter) => library.readChapter(VULGATE_ID, book, chapter);
  return library.bibles.map((bible) =>
    createLibraryReading(library, bible, hasLatin && bible.id !== VULGATE_ID ? readLatin : null),
  );
}

/** @param library Bibliothèque ouverte ; `null` si elle manque, s'installe ou a échoué. */
export function createShelf(texts: TextLookup, library: Library | null): Shelf {
  const psalter = createPsalterReading(texts);
  const [first, ...others] = library === null ? [] : listLibraryReadings(library);
  const offered: Shelf['offered'] = first === undefined ? [psalter] : [first, ...others];
  const all = first === undefined ? offered : [...offered, psalter];
  return { offered, all, find: (id) => all.find(({ bible }) => bible.id === id) ?? null };
}

/** Bible choisie parmi celles qui se proposent ; à défaut, la première. */
export function selectReading({ offered }: Shelf, chosen: BibleId | null): Reading {
  const find = (id: BibleId | null) => offered.find(({ bible }) => bible.id === id);
  return find(chosen) ?? find(FIRST_CHOICE_ID) ?? offered[0];
}
