/** Passage qu'une homélie commente, d'après son titre : « Ch. V, 1, jusqu'au verset 17 ». Pur. */
import type { CommentedPassage } from '@vigilia/content-schema';
import { readRoman } from '@vigilia/text-markup';
import type { BibleIndex } from './bible-index.ts';

/** Livres dont chaque chapitre porte en titre le passage commenté, sans redire l'évangile : le titre du livre le nomme. */
export const COMMENTED_BOOKS: Readonly<Record<string, string>> = { 'homelies-sur-matthieu': 'mt' };

/** « Ch. V, 1 », « Ch. XIII, verset 53 », « Ch. I, v. 1 ». */
const FROM = /^Ch\. ([IVXLC]+), (?:v\. |verset )?(\d+)/u;
const LAST_VERSE = /jusqu(?:’au|es au) v(?:erset|ers\.|\.) (\d+)(?:,? du ch\. ([IVXLC]+|\d+))?$/u;
const LAST_CHAPTER = /jusqu’au ch\. ([IVXLC]+)(?:, (\d+))?$/u;
const END_OF_CHAPTER = /jusqu’à la fin(?: du chapitre)?$/u;

const readChapter = (text: string): number | null => (/^\d/u.test(text) ? Number(text) : readRoman(text));

/** Fin du passage : « jusqu'au verset 17 » s'arrête avant lui, car l'homélie suivante commence là. */
function readEnd(title: string, chapter: number): readonly [chapter: number, verse: number | null] | null {
  const [, verse, other] = LAST_VERSE.exec(title) ?? [];
  if (verse !== undefined) {
    const last = other === undefined ? chapter : readChapter(other);
    return last === null ? null : [last, Number(verse) - 1];
  }
  const [, next, nextVerse] = LAST_CHAPTER.exec(title) ?? [];
  const following = next === undefined ? null : readChapter(next);
  // « Jusqu'au ch. III » : la fin du chapitre II.
  if (following !== null)
    return nextVerse === undefined ? [following - 1, null] : [following, Number(nextVerse)];
  return END_OF_CHAPTER.test(title) ? [chapter, null] : null;
}

/** Verset cité à l'ouverture de l'homélie. */
const OPENING = /«([^»]{12,})/u;
/** Part des mots rares de l'ouverture que ce passage doit avoir : en dessous, le titre se trompe de chapitre ou de verset. */
const SHARE = 0.35;

function isOpenedBy(text: string, { book, from, to }: CommentedPassage, bible: BibleIndex): boolean {
  const words = bible.pickRareWords(OPENING.exec(text)?.[1] ?? '');
  const last = to !== null && to[0] === from[0] ? to[1] : null;
  const range = { book, chapter: from[0], first: from[1], last };
  return words.size === 0 || bible.measureHere(words, range) >= SHARE;
}

/**
 * @param opening Premiers alinéas de l'homélie.
 * @returns `null` si le titre ne dit pas de passage, ou dit un passage qui n'est pas celui que l'homélie cite.
 */
export function readCommentedPassage(
  { book, title, opening }: { readonly book: string; readonly title: string; readonly opening: string },
  bible: BibleIndex,
): CommentedPassage | null {
  const [, number, first] = FROM.exec(title) ?? [];
  const chapter = number === undefined ? null : readRoman(number);
  const verse = Number(first);
  if (chapter === null || !bible.has(book, chapter, verse)) return null;
  const end = readEnd(title, chapter);
  const isAfter =
    end !== null && (end[0] > chapter || (end[0] === chapter && (end[1] === null || end[1] >= verse)));
  const passage: CommentedPassage = {
    ...{ book, from: [chapter, verse] },
    to: isAfter && bible.has(book, end[0], null) ? end : null,
  };
  return isOpenedBy(opening, passage, bible) ? passage : null;
}

/** Chapitres de la Bible que ce passage touche. */
export const listCommentedChapters = ({ from, to }: CommentedPassage): readonly number[] =>
  Array.from({ length: (to?.[0] ?? from[0]) - from[0] + 1 }, (_, index) => from[0] + index);
