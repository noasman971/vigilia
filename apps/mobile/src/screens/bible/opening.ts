/** Où ouvrir la Bible : le passage demandé, sinon le dernier chapitre lu, sinon un premier chapitre. Pur. */
import type { Book, BookId } from '../../library/library-types.ts';
import type { Passage } from './bible-address.ts';
import type { BibleNotes } from './bible-notes.ts';
import { convertChapter, findAnswer, type ChapterPlace } from './chapter-match.ts';
import { PSALMS, selectReading, type Reading, type Shelf } from './shelf.ts';

/** Chapitre ouvert, dans une Bible. */
export type Opening = {
  readonly reading: Reading;
  readonly book: Book;
  readonly chapter: number;
  /** Verset où commencer ; `null` : le haut de la page. */
  readonly verse: number | null;
  /** Vrai : c'est bien le passage demandé. Faux : un repli, à ne pas retenir. */
  readonly isAsked: boolean;
};

/** Livre du premier jour ; le premier psaume si seul le psautier est là. */
const FIRST_BOOK: BookId = 'jn';

function openIn(
  reading: Reading,
  book: BookId,
  chapter: number,
  verse: number | null,
): Omit<Opening, 'isAsked'> | null {
  const found = reading.books.find(({ id }) => id === book);
  const exists = found !== undefined && chapter >= 1 && chapter <= reading.countChapters(book);
  return exists ? { reading, book: found, chapter, verse } : null;
}

/** Bible à laquelle les numéros d'une adresse se rapportent. */
function findSource(shelf: Shelf, { bible, book }: Passage): Reading | null {
  if (bible !== null) return shelf.find(bible);
  const isSource = (reading: Reading) =>
    reading.bible.psalmNumbering === 'vulgate' && reading.countChapters(book) > 0;
  return shelf.all.find(isSource) ?? null;
}

/**
 * Passage aux numéros de la Vulgate, sans aucune Bible qui les suive (bibliothèque publique). Un chapitre qui change de
 * numéro s'ouvre en haut : ses versets ont pu en changer aussi.
 */
function openFromVulgate(reading: Reading, { book, chapter, verse }: Passage) {
  const answer = convertChapter(book, chapter, 'vulgate', reading.bible.psalmNumbering);
  return openIn(reading, book, answer, answer === chapter ? verse : null);
}

function openPassage(shelf: Shelf, notes: BibleNotes, passage: Passage) {
  const { bible, book, chapter, verse } = passage;
  const source = findSource(shelf, passage);
  // Une adresse qui nomme sa version s'ouvre dans cette version.
  if (bible !== null) return source && openIn(source, book, chapter, verse);
  const reading = selectReading(shelf, notes.bible);
  if (source === null) return openFromVulgate(reading, passage);
  const answer = findAnswer(source, reading, book, chapter, verse);
  return answer && openIn(reading, book, answer.chapter, answer.verse);
}

function openLastPlace(shelf: Shelf, notes: BibleNotes) {
  if (notes.place === null) return null;
  const { bible, book, chapter } = notes.place;
  const source = shelf.find(bible);
  const reading = selectReading(shelf, notes.bible);
  const answer = source && findAnswer(source, reading, book, chapter, null);
  return answer && openIn(reading, book, answer.chapter, answer.verse);
}

/** @param passage Passage de l'adresse ; `null` si elle n'en donne pas. */
export function resolveOpening(shelf: Shelf, notes: BibleNotes, passage: Passage | null): Opening | null {
  const asked = passage && openPassage(shelf, notes, passage);
  if (asked !== null) return { ...asked, isAsked: true };
  const reading = selectReading(shelf, notes.bible);
  const other =
    openLastPlace(shelf, notes) ?? openIn(reading, FIRST_BOOK, 1, null) ?? openIn(reading, PSALMS, 1, null);
  return other && { ...other, isAsked: false };
}

/** Endroit d'un chapitre ouvert. */
export const placeOf = ({ reading, book, chapter }: Opening): ChapterPlace => ({
  bible: reading.bible.id,
  book: book.id,
  chapter,
});

/** Chapitre voisin, d'un livre à l'autre ; `null` au bout de la Bible. */
export function findNeighbour({ reading, book, chapter }: Opening, step: 1 | -1) {
  const next = chapter + step;
  if (next >= 1 && next <= reading.countChapters(book.id)) return { book, chapter: next };
  let index = reading.books.findIndex(({ id }) => id === book.id) + step;
  let other = reading.books[index];
  // Une Bible peut ne pas avoir un livre.
  while (other !== undefined && reading.countChapters(other.id) === 0) {
    index += step;
    other = reading.books[index];
  }
  if (other === undefined) return null;
  return { book: other, chapter: step === 1 ? 1 : reading.countChapters(other.id) };
}
