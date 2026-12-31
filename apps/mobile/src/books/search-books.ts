/**
 * Recherche dans les livres à lire : leurs titres d'abord, puis leurs mots, un alinéa à la fois. Mêmes règles que dans la Bible
 * (`search/word-match.ts`). La base trie les chapitres, l'app relit ceux qui restent, par petits paquets : l'écran garde la main
 * entre deux. Les phrases de Vigilia (`missing`) ne répondent jamais. Pur ; rien n'est gardé des mots cherchés.
 */
import type { BookDocument } from '@vigilia/content-schema';
import type { Library } from '../library/library-types.ts';
import { describeGlobPattern } from '../search/letter-patterns.ts';
import { answers } from '../search/word-match.ts';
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

/** Où l'on cherche. À garder d'un rendu à l'autre : un autre objet est une autre recherche. */
export type BookScope = {
  readonly library: SearchedLibrary;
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
/** Au-delà, un mot de plus ne trie presque plus rien. */
const MAX_FILTERED_WORDS = 4;

type SearchedTitle = BookTitle & {
  /** Où l'on cherche : le titre, le numéro, l'auteur, le traducteur. */
  readonly words: string;
};

function listChapterTitles(id: string, book: BookDocument): readonly SearchedTitle[] {
  return book.parts.flatMap((part) =>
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
}

const TITLES = new WeakMap<object, readonly SearchedTitle[]>();

/** Tous les titres des livres ouverts, relevés une fois : les livres d'abord. */
function listTitles(library: Pick<Library, 'readDocument'>): readonly SearchedTitle[] {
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
  TITLES.set(library, titles);
  return titles;
}

/** Livres et chapitres dont le nom a tous ces mots ; aucun sans mot. */
export function searchBookTitles(
  library: Pick<Library, 'readDocument'> | null,
  words: readonly string[],
  book: string | null = null,
): readonly BookTitle[] {
  if (library === null || words.length === 0) return [];
  return listTitles(library).filter(
    (title) =>
      // Dans un livre ouvert, son propre titre n'apprend rien.
      (book === null || (title.book === book && title.chapter !== null)) &&
      answers(title.words, words, LANGUAGE),
  );
}

const listChapterIds = (library: Pick<Library, 'readDocument'>, book: string): readonly string[] =>
  readBook(library, book)?.parts.flatMap(({ chapters }) => chapters.map(({ id }) => id)) ?? [];

/** Chapitres de ce paquet que la base n'écarte pas, dans l'ordre du livre. */
function readCandidates(
  library: SearchedLibrary,
  book: string,
  chapters: readonly string[],
  words: readonly string[],
): readonly (readonly [chapter: string, lines: readonly unknown[]])[] {
  const patterns = words.slice(0, MAX_FILTERED_WORDS).map(describeGlobPattern);
  const sql = `SELECT name, content FROM documents WHERE name IN (${chapters.map(() => '?').join(', ')})${patterns
    .map(() => ' AND content GLOB ?')
    .join('')}`;
  const prefix = `book/${book}/`;
  const names = chapters.map((chapter) => prefix + chapter);
  const found = new Map(
    library.rows.all(sql, ...names, ...patterns).map(({ name, content }) => [String(name), String(content)]),
  );
  return chapters.flatMap((chapter) => {
    const content = found.get(prefix + chapter);
    if (content === undefined) return [];
    const { lines } = JSON.parse(content) as { readonly lines?: unknown };
    return Array.isArray(lines) ? [[chapter, lines as readonly unknown[]] as const] : [];
  });
}

/** Rangs des alinéas qui ont tous ces mots. */
const listHits = (lines: readonly unknown[], words: readonly string[]): readonly number[] =>
  lines.flatMap((stored, line) => {
    const text = readLineText(stored);
    return text !== null && answers(text, words, LANGUAGE) ? [line] : [];
  });

/** Alinéas qui ont tous ces mots, un paquet de chapitres après l'autre, dans l'ordre des livres. Un paquet peut être vide. */
export function* searchBooks(
  { library, book }: BookScope,
  words: readonly string[],
): Generator<readonly BookPassageHit[]> {
  const books = book === null ? listBooks(library).map(({ id }) => id) : [book];
  for (const id of books) {
    const chapters = listChapterIds(library, id);
    for (let first = 0; first < chapters.length; first += CHAPTERS_PER_PACKET) {
      const packet = chapters.slice(first, first + CHAPTERS_PER_PACKET);
      // Un chapitre à la fois : relire une homélie prend déjà le temps d'une image.
      for (const [chapter, lines] of readCandidates(library, id, packet, words)) {
        yield listHits(lines, words).map((line) => ({ book: id, chapter, line }));
      }
      yield [];
    }
  }
}
