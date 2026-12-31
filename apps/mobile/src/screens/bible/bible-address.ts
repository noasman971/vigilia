/**
 * Adresses de la Bible. `/bible?livre=jn&chapitre=1&verset=14&version=fillion` : les numéros sont ceux de cette version,
 * ou ceux de la Vulgate si l'adresse n'en nomme pas. `/bible?psaume=109&verset=3` : un psaume, toujours à la Vulgate.
 * `/bible/note?livre=jn&chapitre=1&versets=14,15&version=fillion` : la note de ces versets.
 * `/bible/messes?livre=jn&chapitre=1&version=fillion` : les messes où ce chapitre est lu. `/bible/peres?…` : les livres qui le citent.
 * `/bible/introduction?livre=jn&auteur=fillion&partie=ev` : l'introduction d'un livre, ou d'une partie de la Bible.
 */
import type { Commentator } from '../../companion/diary.ts';
import type { BibleId, BookId } from '../../library/library-types.ts';
import type { Param } from '../../navigation/address-params.ts';
import type { ChapterPlace } from './chapter-match.ts';
import { PSALMS } from './shelf.ts';

/** Paramètres d'une adresse de la Bible, tels que le routeur les donne. */
export type BibleParams = {
  livre?: string | string[];
  chapitre?: string | string[];
  verset?: string | string[];
  version?: string | string[];
  psaume?: string | string[];
  versets?: string | string[];
  /** Change à chaque appui dans une liste : la page revient au verset, même s'il était déjà demandé. */
  appel?: string | string[];
};

/** Passage demandé. `bible` : `null` si l'adresse ne nomme pas de version ; les numéros sont ceux de la Vulgate. */
export type Passage = {
  readonly bible: BibleId | null;
  readonly book: BookId;
  readonly chapter: number;
  readonly verse: number | null;
};

/** Nombre entier d'une adresse ; `null` s'il manque ou s'il n'en est pas un. */
const readNumberParam = (param: Param): number | null =>
  typeof param === 'string' && /^\d{1,3}$/.test(param) ? Number(param) : null;

const readWordParam = (param: Param): string | null =>
  typeof param === 'string' && /^[a-z0-9-]{1,32}$/.test(param) ? param : null;

/** Passage d'une adresse ; `null` si elle n'en donne pas. */
export function readPassage(params: BibleParams): Passage | null {
  const verse = readNumberParam(params.verset);
  const psalm = readNumberParam(params.psaume);
  if (psalm !== null) return { bible: null, book: PSALMS, chapter: psalm, verse };
  const book = readWordParam(params.livre);
  return book === null
    ? null
    : { bible: readWordParam(params.version), book, chapter: readNumberParam(params.chapitre) ?? 1, verse };
}

/** Versets d'une note, « 1,2,5 », dans l'ordre ; vide si l'un d'eux ne se lit pas. */
export function readVersesParam(param: Param): readonly number[] {
  if (typeof param !== 'string') return [];
  const verses = param.split(',').map(readNumberParam);
  return verses.includes(null) ? [] : (verses as number[]).sort((one, other) => one - other);
}

/** Tous les paramètres d'un passage : ceux d'une adresse précédente s'effacent. */
export const describePassage = ({ bible, book, chapter }: ChapterPlace, verse: number | null) => ({
  livre: book,
  chapitre: String(chapter),
  verset: verse === null ? undefined : String(verse),
  version: bible,
  psaume: undefined,
  appel: undefined,
});

const makeCall = (): string => Date.now().toString(36);

/** Lien vers un passage, depuis une liste. Chaque appui en fait un nouveau (`appel`). */
export const linkToPassage = (place: ChapterPlace, verse: number | null) => ({
  pathname: '/bible' as const,
  params: { ...describePassage(place, verse), appel: makeCall() },
});

/** Passage aux numéros de la Vulgate, ceux du missel et des vieux livres : la Bible ouverte le trouve aux siens. */
export const linkToVulgate = (book: BookId, chapter: number, verse: number | null) => ({
  pathname: '/bible' as const,
  params: { ...describePassage({ bible: '', book, chapter }, verse), version: undefined, appel: makeCall() },
});

const describeChapter = ({ bible, book, chapter }: ChapterPlace) => ({
  livre: book,
  chapitre: String(chapter),
  version: bible,
});

export const linkToChapterMasses = (place: ChapterPlace) => ({
  pathname: '/bible/messes' as const,
  params: describeChapter(place),
});

export const linkToChapterFathers = (place: ChapterPlace) => ({
  pathname: '/bible/peres' as const,
  params: describeChapter(place),
});

/** Paramètres d'une introduction. Sans `auteur`, celle du commentateur choisi. */
export type IntroductionParams = { livre?: string; auteur?: string; partie?: string };

/** @param part Introduction générale (« ev » : les Évangiles) ; sans elle, celle du livre. */
export const linkToIntroduction = (book: BookId, commentator: Commentator, part?: string) => ({
  pathname: '/bible/introduction' as const,
  params: { livre: book, auteur: commentator, partie: part },
});

export const linkToNote = ({ bible, book, chapter }: ChapterPlace, verses: readonly number[]) => ({
  pathname: '/bible/note' as const,
  params: { livre: book, chapitre: String(chapter), version: bible, versets: verses.join(',') },
});
