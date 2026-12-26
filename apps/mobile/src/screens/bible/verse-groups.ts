/** Mise en page d'un chapitre : un verset par ligne, ou les versets à la suite en alinéas. Pur. */
import type { BookId } from '../../library/library-types.ts';
import type { VerseLayout } from './bible-notes.ts';
import type { ReadVerse } from './shelf.ts';

/** Livres en vers : un verset par ligne, quel que soit le choix. */
const VERSE_BOOKS: ReadonlySet<BookId> = new Set(['ps', 'jb', 'pr', 'ct', 'lm', 'si']);
/** Au-delà, l'édition ne marque pas d'alinéa à cet endroit : un seul bloc ne se lirait pas. */
const LONGEST_PARAGRAPH = 40;

/** Alinéas d'un chapitre ; le dernier finit avec lui. */
function splitParagraphs(verses: readonly ReadVerse[]): readonly (readonly ReadVerse[])[] {
  const paragraphs: ReadVerse[][] = [];
  let current: ReadVerse[] = [];
  for (const verse of verses) {
    current.push(verse);
    if (!verse.endsParagraph) continue;
    paragraphs.push(current);
    current = [];
  }
  return current.length === 0 ? paragraphs : [...paragraphs, current];
}

const known = new WeakMap<readonly ReadVerse[], readonly (readonly ReadVerse[])[]>();

/** Alinéas à montrer ; `null` : ce chapitre se lit un verset par ligne. Les mêmes tableaux pour le même chapitre. */
export function listParagraphs(
  book: BookId,
  verses: readonly ReadVerse[],
  layout: VerseLayout,
): readonly (readonly ReadVerse[])[] | null {
  if (layout === 'lines' || VERSE_BOOKS.has(book)) return null;
  const paragraphs = known.get(verses) ?? splitParagraphs(verses);
  known.set(verses, paragraphs);
  return paragraphs.some(({ length }) => length > LONGEST_PARAGRAPH) ? null : paragraphs;
}
