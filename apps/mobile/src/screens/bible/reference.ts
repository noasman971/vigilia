/** Références et citations : « Psaume 22 », « Saint Jean 3, 16-18 ». Pur. */
import type { Book } from '../../library/library-types.ts';
import type { Opening } from './opening.ts';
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

/**
 * Versets à la suite ; « […] » là où le lecteur en a passé.
 * @param chapter Tous les versets du chapitre : un numéro que cette Bible n'a pas (Ps 8, 7 au psautier latin) n'est pas un
 * verset passé.
 */
export function joinVerses(verses: readonly ReadVerse[], chapter: readonly ReadVerse[]): string {
  return verses.reduce((text, verse, index) => {
    const previous = verses[index - 1];
    if (previous === undefined) return verse.text;
    const isPassed = ({ number }: ReadVerse) => number > previous.number && number < verse.number;
    return `${text}${chapter.some(isPassed) ? ' […] ' : ' '}${verse.text}`;
  }, '');
}

/** Texte à partager : les versets, leur référence, le nom de la Bible, et la mention que sa licence demande. */
export function quoteVerses(
  { reading, book, chapter }: Pick<Opening, 'reading' | 'book' | 'chapter'>,
  verses: readonly ReadVerse[],
): string {
  const numbers = verses.map(({ number }) => number);
  const lines = [
    `« ${joinVerses(verses, reading.readChapter(book.id, chapter))} »`,
    `${formatReference(book, chapter, numbers)} (${reading.bible.name})`,
    reading.bible.credit,
  ];
  return lines.filter((line) => line !== '').join('\n');
}
