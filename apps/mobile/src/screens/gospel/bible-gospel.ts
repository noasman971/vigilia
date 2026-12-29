/** Évangile lu dans une Bible française de la bibliothèque, aux versets que dit la référence de la messe. Pur. */
import type { Bible, BibleId, BookId } from '../../library/library-types.ts';
import type { GospelPlace } from '../../liturgy/gospel-name.ts';
import type { Reading } from '../bible/shelf.ts';

/** Texte de l'évangile, et la Bible d'où il vient : l'écran la nomme toujours. */
export type BibleGospel = { readonly bible: Bible; readonly paragraphs: readonly string[] };

/** Verset cité seul : sa référence, « Saint Luc 2, 33 », et la Bible d'où il vient. */
export type GospelVerse = { readonly bible: Bible; readonly reference: string; readonly text: string };

type VerseRange = { readonly chapter: number; readonly first: number; readonly last: number };

const RANGES = /^\d+, \d+(?:-\d+)?(?:; \d+, \d+(?:-\d+)?)*\.?$/u;

/**
 * Derniers versets, dans la Vulgate, des seuls chapitres d'évangile que nos Bibles françaises ne coupent pas toutes comme
 * elle (longueurs comparées le 28 décembre 2026). Là, une autre longueur veut dire d'autres numéros.
 */
const VULGATE_LAST_VERSES: Readonly<Record<string, number>> = {
  'mt 17': 26,
  'mc 4': 40,
  'mc 9': 49,
  'jn 6': 72,
  'jn 11': 56,
};

/** « Saint Matthieu 5, 43-48; 6, 1-4 » : ses versets, chapitre par chapitre. `null` si la référence ne se lit pas. */
export function readVerseRanges(reference: string): readonly VerseRange[] | null {
  const numbers = reference.replace(/^\D+/u, '');
  if (!RANGES.test(numbers)) return null;
  const ranges = [...numbers.matchAll(/(\d+), (\d+)(?:-(\d+))?/gu)].map(
    ([, chapter, first, last = first]) => ({
      ...{ chapter: Number(chapter), first: Number(first), last: Number(last) },
    }),
  );
  return ranges.every(({ first, last }) => first <= last) ? ranges : null;
}

/** Versets demandés, en alinéas ; `null` si un seul manque, ou si ce chapitre n'a pas les numéros de la Vulgate. */
function readRange({ readChapter }: Reading, book: BookId, { chapter, first, last }: VerseRange) {
  const verses = readChapter(book, chapter);
  const expected = VULGATE_LAST_VERSES[`${book} ${chapter}`];
  if (expected !== undefined && verses.at(-1)?.number !== expected) return null;
  const wanted = verses.filter(({ number }) => number >= first && number <= last);
  if (wanted.length !== last - first + 1) return null;
  const paragraphs: string[][] = [[]];
  for (const { text, endsParagraph } of wanted) {
    paragraphs.at(-1)?.push(text);
    if (endsParagraph) paragraphs.push([]);
  }
  return paragraphs.filter((texts) => texts.length > 0).map((texts) => texts.join(' '));
}

/** Bibles françaises, celle du lecteur d'abord, puis dans l'ordre de la bibliothèque. */
export function listFrenchBibles(readings: readonly Reading[], chosen: BibleId | null): readonly Reading[] {
  const french = readings.filter(({ bible }) => bible.language === 'fr');
  const isChosen = ({ bible }: Reading) => bible.id === chosen;
  return [...french.filter(isChosen), ...french.filter((reading) => !isChosen(reading))];
}

/**
 * L'évangile dans la première Bible qui l'a en entier.
 * @param readings Bibles françaises, dans l'ordre du choix (`listFrenchBibles`).
 */
export function findBibleGospel(
  readings: readonly Reading[],
  { book, reference }: Pick<GospelPlace, 'book' | 'reference'>,
): BibleGospel | null {
  const ranges = readVerseRanges(reference);
  if (ranges === null) return null;
  for (const reading of readings) {
    const parts = ranges.map((range) => readRange(reading, book, range));
    if (!parts.includes(null))
      return { bible: reading.bible, paragraphs: parts.flatMap((part) => part ?? []) };
  }
  return null;
}

/**
 * Premier verset de l'évangile, entier, mot pour mot : dans la Bible où l'écran de l'évangile le lit, ou `null` si aucune
 * n'a tout le passage.
 */
export function findFirstVerse(readings: readonly Reading[], place: GospelPlace): GospelVerse | null {
  const { book, chapter, verse, reference } = place;
  const bible = findBibleGospel(readings, place)?.bible;
  const verses = readings.find((reading) => reading.bible === bible)?.readChapter(book, chapter) ?? [];
  const first = verses.find(({ number }) => number === verse);
  if (bible === undefined || first === undefined) return null;
  const name = reference.replace(/\d.*$/u, '');
  return { bible, reference: `${name}${chapter}, ${verse}`, text: first.text };
}
