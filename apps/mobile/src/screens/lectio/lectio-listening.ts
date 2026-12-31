/** Ce que la lectio fait lire : le passage du jour, puis, pour méditer, les versets gardés et les trois questions. Pur. */
import type { Passage } from '../../companion/texts.ts';
import type { BibleVerse, BookId } from '../../library/library-types.ts';
import { createUnits, listTextUnits, listVerseUnits, type SpokenUnit } from '../../listening/spoken-text.ts';
import { MEDITATION_QUESTIONS, readKeptVerse } from './lectio-words.ts';

export type ChapterReader = (book: BookId, chapter: number) => readonly BibleVerse[];

export const nameLectioChapter = (book: BookId, chapter: number): string => `${book}|${chapter}`;
export const nameQuestion = (index: number): string => `question/${index}`;

/** Un verset gardé, comme la page le cite. */
export const quoteVerse = (text: string): string => `« ${text} »`;

/** Versets de ces passages, d'un chapitre à l'autre. */
export const listPassageUnits = (
  passages: readonly Passage[],
  readChapter: ChapterReader,
): readonly SpokenUnit[] =>
  passages.flatMap(({ book, first, last }) =>
    Array.from({ length: last - first + 1 }, (_, index) => first + index).flatMap((chapter) =>
      listVerseUnits(nameLectioChapter(book, chapter), readChapter(book, chapter)),
    ),
  );

/** @param kept Versets gardés, dans l'ordre de la page. */
export function listMeditationUnits(
  kept: readonly string[],
  readChapter: ChapterReader,
): readonly SpokenUnit[] {
  const verses = kept.flatMap((place) => {
    const { book, chapter, verse } = readKeptVerse(place);
    const found = readChapter(book, chapter).find(({ number }) => number === verse);
    return found === undefined ? [] : listTextUnits(place, quoteVerse(found.text));
  });
  const questions = MEDITATION_QUESTIONS.flatMap(({ title, text }, index) =>
    createUnits(nameQuestion(index), `${title} ${text}`),
  );
  return [...verses, ...questions];
}
