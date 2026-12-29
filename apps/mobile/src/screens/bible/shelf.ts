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

/** Chapitres d'un livre, du premier au dernier. */
export type ChapterRange = { readonly book: BookId; readonly first: number; readonly last: number };

/** Verset dont le texte peut répondre à des mots cherchés. */
export type Candidate = { readonly chapter: number; readonly verse: number; readonly text: string };

/** Une Bible ouverte : ses livres, ses chapitres, à ses propres numéros. */
export type Reading = {
  readonly bible: Bible;
  readonly books: readonly Book[];
  /** Nombre de chapitres d'un livre dans cette Bible ; 0 si elle ne l'a pas. */
  countChapters(book: BookId): number;
  /** Versets d'un chapitre, dans l'ordre ; vide s'il manque ou s'il ne se lit pas. */
  readChapter(book: BookId, chapter: number): readonly ReadVerse[];
  /** Premier tri, large : l'appelant contrôle chaque texte. `words` : mots repliés (`readSearchedWords`). */
  listCandidates(range: ChapterRange, words: readonly string[]): readonly Candidate[];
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

const createPsalterReading = (texts: TextLookup): Reading => ({
  bible: PSALTER,
  books: [PSALTER_BOOK],
  countChapters: (book) => (book === PSALMS ? PSALM_COUNT : 0),
  readChapter: (book, chapter) => (isPsalm(book, chapter) ? readPsalm(texts, chapter) : []),
  listCandidates: ({ book, first, last }) => {
    if (book !== PSALMS) return [];
    const psalms = Array.from({ length: last - first + 1 }, (_, index) => first + index);
    return psalms.flatMap((chapter) =>
      readPsalmSources(texts, chapter).map(({ number, text }) => ({ chapter, verse: number, text })),
    );
  },
});

const COUNT_SQL = `SELECT MAX(chapter) AS chapters FROM verses WHERE bible = ? AND book = ?`;
const CANDIDATES_SQL = `SELECT chapter, verse, text FROM verses
  WHERE bible = ? AND book = ? AND chapter BETWEEN ? AND ?`;
/** Au-delà, un mot de plus ne trie presque plus rien. */
const MAX_FILTERED_WORDS = 6;

/**
 * Motif `LIKE` d'un mot replié. SQLite ne replie que les capitales sans accent : une lettre qui peut en porter un devient
 * « _ » ; « ae » et « oe », qui sont aussi « æ » et « œ », deviennent « _% ».
 */
export const describeLikePattern = (word: string): string =>
  `%${word.replace(/[ao]e|æ/g, '_%').replace(/[aceiosuy]|[^%a-z0-9]/g, '_')}%`;

/** « ae », « oe », « æ » ou « œ » : en latin, le repli n'en fait qu'un signe (`search-bible.ts`). */
const LIGATURE = '(?:[aàáâãäoòóôõö]\\p{M}*[eèéêë]|[æǽœ])';

/** Début de ce signe : un mot cherché peut s'arrêter à son « a » ou à son « o ». */
const LIGATURE_START = '[æǽœ]|[aàáâãäoòóôõö](?=\\p{M}*[eèéêë])';

/** Lettres du texte que le repli confond : « j » se cherche par « i ». « ś » et « ī » viennent des sources. */
const FOLDED_LETTERS: Readonly<Record<string, string>> = {
  ae: LIGATURE,
  oe: LIGATURE,
  æ: LIGATURE,
  a: `(?:[aàáâãä]|${LIGATURE_START})`,
  c: '[cç]',
  e: '[eèéêë]',
  i: '[ijìíîïī]',
  n: '[nñ]',
  o: `(?:[oòóôõö]|${LIGATURE_START})`,
  s: '[sś]',
  u: '[uùúûü]',
  y: '[yýÿ]',
};

/** Motif d'un mot replié dans le texte tel qu'il est : bien moins long que de replier chaque verset. */
const describeWordPattern = (word: string): RegExp =>
  new RegExp(
    word.replace(/[ao]e|./gu, (letters) => `${FOLDED_LETTERS[letters] ?? letters}\\p{M}*`),
    'iu',
  );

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
    listCandidates: ({ book, first, last }, words) => {
      const patterns = words.slice(0, MAX_FILTERED_WORDS).map(describeLikePattern);
      const filters = patterns.map(() => ' AND text LIKE ?').join('');
      const sql = `${CANDIDATES_SQL}${filters} ORDER BY chapter, verse`;
      const letters = words.map(describeWordPattern);
      return library.rows
        .all(sql, bible.id, book, first, last, ...patterns)
        .filter(({ text }) => letters.every((pattern) => pattern.test(String(text))))
        .map((row) => ({
          chapter: Number(row.chapter),
          verse: Number(row.verse),
          text: String(row.text),
        }));
    },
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
