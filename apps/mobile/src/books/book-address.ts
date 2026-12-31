/**
 * Adresse d'un passage d'un livre : `/livre/imitation/3.21?ligne=4&debut=120&fin=180`. La ligne est le rang de l'alinéa ; début et
 * fin se comptent en caractères de son texte (`readLineText`). `mots` : les mots cherchés, à marquer dans la page.
 * `/livre/imitation/note?chapitre=3.21&passages=4.0.120,4.121.180` : la note de ces passages. Pur.
 */
import type { BookLine } from '@vigilia/content-schema';
import type { Param } from '../navigation/address-params.ts';
import { readSearchedWords } from '../search/word-match.ts';
import { formatSpan, readSpan, sortSpans, type TextSpan } from './book-passages.ts';
import { readLineText } from './book-texts.ts';
import type { LineInChapter } from './line-places.ts';

/** Passage dans un chapitre. */
export type BookSpan = {
  readonly line: number;
  readonly start: number;
  /** Première place après le passage ; sans elle, on ne vient qu'à un endroit. */
  readonly end?: number;
};

export type BookPassage = BookSpan & { readonly book: string; readonly chapter: string };

/** Paramètres d'un passage, tels que le routeur les donne. */
export type BookPassageParams = {
  ligne?: string | string[];
  debut?: string | string[];
  fin?: string | string[];
  mots?: string | string[];
};

/** Ce qu'une liste demande de montrer dans un chapitre. */
export type AskedPassage = BookSpan & {
  /** Mots à marquer, repliés ; vide : aucun. */
  readonly words: readonly string[];
};

/** Lien vers un passage. @param typed Mots cherchés, tels que tapés. */
export const linkToBookPassage = ({ book, chapter, line, start, end }: BookPassage, typed?: string) => ({
  pathname: '/livre/[livre]/[chapitre]' as const,
  params: {
    ...{ livre: book, chapitre: chapter, ligne: String(line), debut: String(start) },
    ...(end !== undefined && { fin: String(end) }),
    ...(typed !== undefined && { mots: typed }),
  },
});

/** Un autre chapitre s'ouvre dans la même page : le passage demandé ne le suit pas. */
export const linkToNextChapter = (chapter: string) => ({
  ...{ chapitre: chapter, ligne: undefined, debut: undefined, fin: undefined, mots: undefined },
});

const readRank = (param: Param): number | null =>
  typeof param === 'string' && /^\d{1,6}$/.test(param) ? Number(param) : null;

/** Passage demandé ; `null` si l'adresse n'en donne pas, ou s'il n'est pas dans ce chapitre. */
export function readAskedPassage(params: BookPassageParams, lines: readonly BookLine[]): AskedPassage | null {
  const line = readRank(params.ligne);
  const text = line === null ? null : readLineText(lines[line]);
  if (line === null || text === null) return null;
  const start = readRank(params.debut) ?? 0;
  const end = readRank(params.fin);
  if (start >= text.length && start > 0) return null;
  const isWhole = end !== null && end > start && end <= text.length;
  const words = typeof params.mots === 'string' ? readSearchedWords(params.mots, 'fr') : [];
  return { line, start, ...(isWhole && { end }), words };
}

/** Lettres laissées au-dessus du passage : deux lignes environ. */
const ROOM_ABOVE = 90;

/** Où mettre la page. Un alinéa peut faire plusieurs écrans : la part de son texte dit où est le passage. */
export function placePassage({ line, start }: BookSpan, lines: readonly BookLine[]): LineInChapter {
  const { length } = readLineText(lines[line]) ?? '';
  return { line, part: length === 0 ? 0 : Math.max(0, start - ROOM_ABOVE) / length };
}

export type BookNoteParams = { chapitre?: string | string[]; passages?: string | string[] };

export const linkToBookNote = (
  { book, chapter }: { readonly book: string; readonly chapter: string },
  spans: readonly TextSpan[],
) => ({
  pathname: '/livre/[livre]/note' as const,
  params: { livre: book, chapitre: chapter, passages: spans.map(formatSpan).join() },
});

/** Passages d'une note, dans l'ordre du livre ; vide si l'un d'eux ne se lit pas. */
export function readSpansParam(param: Param): readonly TextSpan[] {
  if (typeof param !== 'string') return [];
  const spans = param.split(',').map(readSpan);
  return spans.includes(null) ? [] : sortSpans(spans as TextSpan[]);
}
