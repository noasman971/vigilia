/** Mise en page d'un chapitre : un verset par ligne, ou les versets à la suite en alinéas ; deux Bibles ensemble. Pur. */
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

/** Versets d'une seconde Bible, rangés sous ceux de la première. */
export type VerseAnswers = {
  /** Ceux qui viennent avant le premier verset : le titre d'un psaume, que le psautier latin ne garde pas. */
  readonly before: readonly ReadVerse[];
  /** Par numéro : le même verset, puis ceux que la première Bible n'a pas. */
  readonly under: ReadonlyMap<number, readonly ReadVerse[]>;
};

/** Range chaque verset de la seconde Bible sous le même, ou à défaut sous celui qui le précède : aucun ne se perd. */
export function groupAnswers(verses: readonly ReadVerse[], others: readonly ReadVerse[]): VerseAnswers {
  const before: ReadVerse[] = [];
  const under = new Map<number, ReadVerse[]>();
  for (const other of others) {
    const above = verses.findLast(({ number }) => number <= other.number);
    if (above === undefined) before.push(other);
    else under.set(above.number, [...(under.get(above.number) ?? []), other]);
  }
  return { before, under };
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
