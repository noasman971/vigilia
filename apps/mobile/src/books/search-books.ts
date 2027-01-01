/**
 * Recherche dans les livres à lire : leurs titres d'abord, puis leurs mots, un alinéa à la fois. Mêmes règles que dans la Bible
 * (`search/word-match.ts`). Chaque chapitre se lit et se replie une fois, tant que l'écran de recherche est ouvert, un à la fois :
 * l'écran garde la main entre deux. Les phrases de Vigilia (`missing`) ne répondent jamais. Pur ; rien n'est gardé des mots
 * cherchés.
 */
import type { BookDocument } from '@vigilia/content-schema';
import type { Library } from '../library/library-types.ts';
import { findLines, foldLines, type FoldedLines } from '../search/folded-lines.ts';
import {
  listBooks,
  nameEntry,
  nameHands,
  nameInBook,
  nameNumber,
  readBook,
  readLineText,
} from './book-texts.ts';

type SearchedLibrary = Pick<Library, 'readDocument' | 'rows'>;

/** Chapitre prêt à répondre : une ligne par alinéa. */
type SearchedChapter = { readonly id: string; readonly lines: FoldedLines };

/** Livres où l'on cherche. À garder d'un rendu à l'autre : d'autres reliraient tout. */
export type SearchedBooks = {
  readonly library: SearchedLibrary;
  /** Chapitres d'un livre, dans l'ordre, lus et repliés à mesure, la première fois seulement. */
  readChapters(book: string): Iterable<SearchedChapter>;
};

/** Où l'on cherche. À garder aussi : un autre objet est une autre recherche. */
export type BookScope = {
  readonly books: SearchedBooks;
  /** Un seul livre ; `null` : tous. */
  readonly book: string | null;
};

/** Titre trouvé : celui du livre (`chapter` : `null`), ou d'un de ses chapitres. */
export type BookTitle = {
  readonly book: string;
  readonly chapter: string | null;
  readonly title: string;
  /** Où c'est, « Le Bateau, Partie une, chapitre II » ; pour un livre, son auteur et son traducteur. */
  readonly place: string;
};

/** Alinéa trouvé ; son texte se lit au moment de le montrer. */
export type BookPassageHit = {
  readonly book: string;
  readonly chapter: string;
  /** Rang de l'alinéa dans son chapitre, depuis 0. */
  readonly line: number;
};

const LANGUAGE = 'fr';
/** Chapitres lus d'un coup : une homélie peut en valoir vingt. */
const CHAPTERS_PER_PACKET = 8;

/** Un texte sur une seule ligne. */
const toLine = (text: string) => text.replaceAll('\n', ' ');

type SearchedTitle = BookTitle & {
  /** Où l'on cherche : le titre, le numéro, l'auteur, le traducteur. */
  readonly words: string;
};

const CHAPTER_TITLES = new WeakMap<BookDocument, readonly SearchedTitle[]>();

/** Titres des chapitres d'un livre, relevés une fois. */
function listChapterTitles(id: string, book: BookDocument): readonly SearchedTitle[] {
  const known = CHAPTER_TITLES.get(book);
  if (known !== undefined) return known;
  const titles = book.parts.flatMap((part) =>
    part.chapters.map((entry) => ({
      ...{ book: id, chapter: entry.id, title: nameEntry(entry) },
      place: nameInBook(book, entry.id),
      words: [
        // Les premiers mots d'un chapitre sans titre ne sont pas un titre : le texte, lui, répond déjà.
        ...(entry.title === '' ? [] : [entry.title]),
        ...(entry.number === null ? [] : [`${nameNumber(part, entry.number)} ${part.name}`]),
      ].join(' '),
    })),
  );
  CHAPTER_TITLES.set(book, titles);
  return titles;
}

type SearchedTitles = { readonly titles: readonly SearchedTitle[]; readonly lines: FoldedLines };
const TITLES = new WeakMap<object, SearchedTitles>();

/** Tous les titres des livres ouverts, relevés et repliés une fois : les livres d'abord. */
function listTitles(library: Pick<Library, 'readDocument'>): SearchedTitles {
  const known = TITLES.get(library);
  if (known !== undefined) return known;
  const books = listBooks(library);
  const titles = [
    ...books.map((book) => ({
      ...{ book: book.id, chapter: null, title: book.title, place: nameHands(book) },
      words: `${book.title} ${nameHands(book)}`,
    })),
    ...books.flatMap(({ id }) => {
      const book = readBook(library, id);
      return book === null ? [] : listChapterTitles(id, book);
    }),
  ];
  const lines = foldLines(titles.map(({ words }) => toLine(words)).join('\n'), LANGUAGE);
  const found = { titles, lines };
  TITLES.set(library, found);
  return found;
}

/** Relève les titres avant le premier mot, un livre à la fois : la première lettre tapée n'attend pas. */
export function* prepareBookTitles(library: Pick<Library, 'readDocument'>): Generator<undefined> {
  const books = TITLES.has(library) ? [] : listBooks(library);
  for (const { id } of books) {
    const book = readBook(library, id);
    if (book !== null) listChapterTitles(id, book);
    yield undefined;
  }
  listTitles(library);
  yield undefined;
}

/** Livres et chapitres dont le nom a tous ces mots ; aucun sans mot. */
export function searchBookTitles(
  library: Pick<Library, 'readDocument'> | null,
  words: readonly string[],
  book: string | null = null,
): readonly BookTitle[] {
  if (library === null || words.length === 0) return [];
  const { titles, lines } = listTitles(library);
  return (
    findLines(lines, words, LANGUAGE)
      .flatMap((rank) => titles[rank] ?? [])
      // Dans un livre ouvert, son propre titre n'apprend rien.
      .filter((title) => book === null || (title.book === book && title.chapter !== null))
  );
}

const listChapterIds = (library: Pick<Library, 'readDocument'>, book: string): readonly string[] =>
  readBook(library, book)?.parts.flatMap(({ chapters }) => chapters.map(({ id }) => id)) ?? [];

/** Textes bruts de ces chapitres, d'un coup ; un chapitre absent de la base n'y est pas. */
function readPacket(
  { rows }: SearchedLibrary,
  book: string,
  chapters: readonly string[],
): ReadonlyMap<string, string> {
  const prefix = `book/${book}/`;
  const sql = `SELECT name, content FROM documents WHERE name IN (${chapters.map(() => '?').join(', ')})`;
  const found = rows.all(sql, ...chapters.map((chapter) => prefix + chapter));
  return new Map(found.map(({ name, content }) => [String(name).slice(prefix.length), String(content)]));
}

/** Un alinéa par ligne ; une ligne vide pour une phrase de Vigilia. Un chapitre sans alinéas ne répond pas. */
function foldChapter(content: string | undefined): FoldedLines {
  const document = content === undefined ? null : (JSON.parse(content) as { readonly lines?: unknown });
  const lines: readonly unknown[] = Array.isArray(document?.lines) ? document.lines : [];
  return foldLines(lines.map((line) => toLine(readLineText(line) ?? '')).join('\n'), LANGUAGE);
}

const NOTHING_READ: ReadonlyMap<string, string> = new Map();

export function openSearchedBooks(library: SearchedLibrary): SearchedBooks {
  const chapterIds = new Map<string, readonly string[]>();
  /** Chapitres repliés, par « livre/chapitre ». */
  const folded = new Map<string, FoldedLines>();
  function* readChapters(book: string): Generator<SearchedChapter> {
    const ids = chapterIds.get(book) ?? listChapterIds(library, book);
    chapterIds.set(book, ids);
    for (let first = 0; first < ids.length; first += CHAPTERS_PER_PACKET) {
      const packet = ids.slice(first, first + CHAPTERS_PER_PACKET);
      const missing = packet.filter((id) => !folded.has(`${book}/${id}`));
      const contents = missing.length === 0 ? NOTHING_READ : readPacket(library, book, missing);
      // Un chapitre à la fois : replier une homélie prend déjà le temps d'une image.
      for (const id of packet) {
        const lines = folded.get(`${book}/${id}`) ?? foldChapter(contents.get(id));
        folded.set(`${book}/${id}`, lines);
        yield { id, lines };
      }
    }
  }
  return { library, readChapters };
}

/** Chapitres de ces livres, dans l'ordre. */
function* listSearched({ books, book }: BookScope): Generator<SearchedChapter & { readonly book: string }> {
  const ids = book === null ? listBooks(books.library).map(({ id }) => id) : [book];
  for (const id of ids) for (const chapter of books.readChapters(id)) yield { ...chapter, book: id };
}

/** Lit les titres, puis les chapitres, avant le premier mot : un à la fois. */
export function* prepareBooks(scope: BookScope): Generator<undefined> {
  yield* prepareBookTitles(scope.books.library);
  const chapters = listSearched(scope);
  while (chapters.next().done !== true) yield undefined;
}

/** Alinéas qui ont tous ces mots, un chapitre après l'autre, dans l'ordre des livres. Un paquet peut être vide. */
export function* searchBooks(
  scope: BookScope,
  words: readonly string[],
): Generator<readonly BookPassageHit[]> {
  for (const { book, id, lines } of listSearched(scope)) {
    yield findLines(lines, words, LANGUAGE).map((line) => ({ book, chapter: id, line }));
  }
}
