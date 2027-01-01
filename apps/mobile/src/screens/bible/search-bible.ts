/**
 * Recherche de mots dans une Bible, sans accents ni capitales. Chaque livre se lit et se replie une fois, tant que l'écran de
 * recherche est ouvert ; ensuite, toute la Bible répond en quelques millisecondes. Pur ; rien n'est gardé des mots cherchés.
 */
import type { BookId } from '../../library/library-types.ts';
import { findLines, foldLines, type FoldedLines } from '../../search/folded-lines.ts';
import type { Reading } from './shelf.ts';

/** Verset trouvé ; son texte se lit au moment de le montrer. */
export type VerseHit = { readonly book: BookId; readonly chapter: number; readonly verse: number };

/** Livre prêt à répondre : une ligne par verset, et le verset de chaque ligne. */
type SearchedBook = { readonly lines: FoldedLines; readonly verses: readonly VerseHit[] };

/** Bible où l'on cherche. À garder d'un rendu à l'autre : une autre relirait tout. */
export type SearchedBible = Pick<Reading, 'bible' | 'books'> & {
  /** Lit et replie un livre, la première fois seulement. */
  readBook(book: BookId): SearchedBook;
};

/** @throws Si les lignes et les versets ne se répondent pas un à un : un verset faux serait pire que pas de réponse. */
function foldBook({ bible, readTexts }: Reading, book: BookId): SearchedBook {
  const chapters = readTexts(book).filter(({ verses }) => verses.length > 0);
  const lines = foldLines(chapters.map((chapter) => chapter.lines).join('\n'), bible.language);
  const verses = chapters.flatMap(({ chapter, verses: numbers }) =>
    numbers.map((verse) => ({ book, chapter, verse })),
  );
  if (verses.length > 0 && verses.length !== lines.starts.length) {
    throw new Error(`${bible.id} ${book} : ${lines.starts.length} lignes pour ${verses.length} versets.`);
  }
  return { lines, verses };
}

export function openSearchedBible(reading: Reading): SearchedBible {
  const known = new Map<BookId, SearchedBook>();
  const readBook = (book: BookId): SearchedBook => {
    const ready = known.get(book) ?? foldBook(reading, book);
    known.set(book, ready);
    return ready;
  };
  return { bible: reading.bible, books: reading.books, readBook };
}

/** Lit la Bible avant le premier mot, un livre à la fois. */
export function* prepareBible({ books, readBook }: SearchedBible): Generator<undefined> {
  for (const { id } of books) {
    readBook(id);
    yield undefined;
  }
}

/** Versets qui ont tous ces mots, un livre après l'autre, dans l'ordre. Un paquet peut être vide. */
export function* searchBible(
  { bible, books, readBook }: SearchedBible,
  words: readonly string[],
): Generator<readonly VerseHit[]> {
  for (const { id } of books) {
    const { lines, verses } = readBook(id);
    yield findLines(lines, words, bible.language).flatMap((line) => verses[line] ?? []);
  }
}
