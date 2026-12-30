/** Référence d'un évangile, en français. Pur. */
import type { BookId } from '../library/library-types.ts';

const EVANGELISTS: readonly (readonly [latin: RegExp, book: BookId, name: string])[] = [
  [/^\W*(?:Matt|Mt)\p{L}*\.?\s*/iu, 'mt', 'Saint Matthieu'],
  [/^\W*(?:Marc|Mc)\p{L}*\.?\s*/iu, 'mc', 'Saint Marc'],
  [/^\W*(?:Luc|Lc)\p{L}*\.?\s*/iu, 'lc', 'Saint Luc'],
  [/^\W*(?:Joan|Joh|Io|Jn)\p{L}*\.?\s*/iu, 'jn', 'Saint Jean'],
];

/** « Saint Luc ». */
export const nameGospelBook = (book: BookId): string =>
  EVANGELISTS.find(([, known]) => known === book)?.[2] ?? book;

export type GospelPlace = {
  /** « Saint Luc 2, 33-40 ». */
  readonly reference: string;
  readonly book: BookId;
  readonly chapter: number;
  readonly verse: number;
};

/** « Luc 2:33-40 » : « Saint Luc 2, 33-40 ». `null` si la référence ne se lit pas. */
export function describeGospelPlace(latin: string | null): GospelPlace | null {
  const known = EVANGELISTS.find(([pattern]) => pattern.test(latin ?? ''));
  if (latin === null || known === undefined) return null;
  const [pattern, book, name] = known;
  const numbers = latin.replace(pattern, '').trim();
  const [, chapter, verse] = /^(\d+)\s*[:,]\s*(\d+)/u.exec(numbers) ?? [];
  if (chapter === undefined || verse === undefined) return null;
  return {
    reference: `${name} ${numbers.replace(/(\d)\s*:\s*(\d)/gu, '$1, $2')}`,
    ...{ book, chapter: Number(chapter), verse: Number(verse) },
  };
}

/**
 * L'évangile que la bibliothèque donne pour un jour, si c'est celui de la messe montrée. À Noël, elle a celui de la troisième
 * messe, et l'app ouvre d'abord la première.
 * @param known Passage de la bibliothèque ; `undefined` : elle n'en a pas ce jour-là.
 * @param latin Référence latine de l'évangile montré ; illisible ou absente, elle ne contredit rien.
 */
export function matchGospel<T extends Pick<GospelPlace, 'book' | 'chapter'>>(
  known: T | undefined,
  latin: string | null,
): T | null {
  if (known === undefined) return null;
  const shown = describeGospelPlace(latin);
  return shown === null || (shown.book === known.book && shown.chapter === known.chapter) ? known : null;
}
