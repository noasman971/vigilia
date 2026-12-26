/** Références et citations : « Psaume 22 », « Saint Jean 3, 16-18 ». Pur. */
import type { Bible, Book } from '../../library/library-types.ts';
import { PSALMS, type ReadVerse } from './shelf.ts';

/** Nom d'un livre sans son autre nom entre parenthèses : « 1 Samuel (1 Rois) » se dit « 1 Samuel ». */
export const nameBook = ({ name }: Book): string => name.replace(/ \(.*\)$/, '');

/** « Saint Jean 3 », « Psaume 22 ». */
export const nameChapter = (book: Book, chapter: number): string =>
  `${book.id === PSALMS ? 'Psaume' : nameBook(book)} ${chapter}`;

/** Titre d'une page, sous le nom latin du livre : « Chapitre 3 », « Psaume 22 ». */
export const nameChapterAlone = (book: Book, chapter: number): string =>
  `${book.id === PSALMS ? 'Psaume' : 'Chapitre'} ${chapter}`;

/** Suites de numéros qui se touchent. */
function listRanges(numbers: readonly number[]) {
  const ranges: { first: number; last: number }[] = [];
  for (const number of [...new Set(numbers)].sort((one, other) => one - other)) {
    const range = ranges.at(-1);
    if (range?.last === number - 1) range.last = number;
    else ranges.push({ first: number, last: number });
  }
  return ranges;
}

/** « Psaume 109, 1-3 et 5 ». Sans verset, le chapitre entier. */
export function formatReference(book: Book, chapter: number, verses: readonly number[]): string {
  const words = listRanges(verses).map(({ first, last }) =>
    first === last ? `${first}` : `${first}-${last}`,
  );
  const last = words.pop();
  const name = nameChapter(book, chapter);
  if (last === undefined) return name;
  return `${name}, ${words.length === 0 ? last : `${words.join(', ')} et ${last}`}`;
}

/** Versets d'un chapitre, par leurs numéros, dans l'ordre. */
export const pickVerses = (verses: readonly ReadVerse[], numbers: readonly number[]): readonly ReadVerse[] =>
  verses.filter(({ number }) => numbers.includes(number));

/** Versets à la suite ; « […] » là où le lecteur en a passé. */
export function joinVerses(verses: readonly ReadVerse[]): string {
  return verses.reduce((text, verse, index) => {
    const previous = verses[index - 1];
    if (previous === undefined) return verse.text;
    return `${text}${verse.number === previous.number + 1 ? ' ' : ' […] '}${verse.text}`;
  }, '');
}

/** Texte à partager : les versets, leur référence, le nom de la Bible, et la mention que sa licence demande. */
export function quoteVerses(bible: Bible, book: Book, chapter: number, verses: readonly ReadVerse[]): string {
  const numbers = verses.map(({ number }) => number);
  const lines = [
    `« ${joinVerses(verses)} »`,
    `${formatReference(book, chapter, numbers)} (${bible.name})`,
    bible.credit,
  ];
  return lines.filter((line) => line !== '').join('\n');
}
