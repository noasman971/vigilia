/**
 * Texte montré, en phrases à faire lire. Chaque phrase garde sa place : la page la marque. Aucun mot n'est ajouté ni changé ;
 * seuls partent les signes qui ne se disent pas. Pur.
 */
import type { BookLine } from '@vigilia/content-schema';
import { formatSpan, listLineSentences, readSpan } from '../books/book-passages.ts';
import { readLineText } from '../books/book-texts.ts';
import { listSentences, type Sentence } from '../books/sentences.ts';
import { joinRuns, sliceRuns } from '../prayer-text/line-breaker.ts';
import type { PrayerRun } from '../prayer-text/runs.ts';

export type SpokenUnit = {
  /** Où elle est dans la page : « 4.120.180 » pour les places 120 à 180 de l'alinéa 4. */
  readonly key: string;
  readonly text: string;
};

/** ℣, ℟, croix, feuille, pauses du chant, et les marques d'italique d'un livre. */
const SILENT = /[℣℟]\.?|[✠❧*†‡⟦⟧]/gu;
/** Signe en tête d'une ligne : sans lui, « ℣. » ferait une phrase. */
const LEADING_SIGN = /^\s*(?:[℣℟]\.?\s*)?/u;
/** Android refuse un texte de plus de 4 000 signes. */
const LONGEST = 3000;

/** Blanc à changer en une espace simple. Celles qui le sont déjà, entre presque tous les mots, ne se touchent pas. */
const UNEVEN_SPACE = /\s{2,}|[^\S ]/gu;

/** Ce que dit la voix : les mots du texte, sans ses signes. */
export const toSpokenWords = (text: string): string =>
  text.replace(SILENT, ' ').replace(UNEVEN_SPACE, ' ').trim();

const hasWords = (text: string): boolean => /[\p{L}\d]/u.test(text);

/** Coupe une phrase trop longue après une ponctuation, sinon entre deux mots. */
export function cutLongSentence(text: string, longest = LONGEST): readonly string[] {
  if (text.length <= longest) return [text];
  const head = text.slice(0, longest);
  const pause = Math.max(...['; ', ': ', ', '].map((mark) => head.lastIndexOf(mark)));
  const place = pause > longest / 2 ? pause + 1 : head.lastIndexOf(' ');
  if (place <= 0) return [head, ...cutLongSentence(text.slice(longest), longest)];
  return [text.slice(0, place), ...cutLongSentence(text.slice(place + 1), longest)];
}

/** Une phrase, ou rien si elle n'a pas de mots. Coupée, ses morceaux gardent sa place. */
export const createUnits = (key: string, text: string): readonly SpokenUnit[] => {
  const words = toSpokenWords(text);
  return hasWords(words) ? cutLongSentence(words).map((piece) => ({ key, text: piece })) : [];
};

/** Phrases d'un texte sur plusieurs lignes ; une phrase ne passe jamais une ligne. */
export function listTextSentences(text: string): readonly Sentence[] {
  let place = 0;
  return text.split('\n').flatMap((line) => {
    const start = place + (LEADING_SIGN.exec(line)?.[0].length ?? 0);
    place += line.length + 1;
    return listSentences(text.slice(start, place - 1)).map((sentence) => ({
      start: start + sentence.start,
      end: start + sentence.end,
    }));
  });
}

/** Une phrase montrée, et sa place. */
const formatPlace = (place: string, { start, end }: Sentence): string => `${place}.${start}.${end}`;

/** @param place Nom du texte dans sa page. */
export const listTextUnits = (place: string, text: string): readonly SpokenUnit[] =>
  listTextSentences(text).flatMap((sentence) =>
    createUnits(formatPlace(place, sentence), text.slice(sentence.start, sentence.end)),
  );

/** Numéro de verset en exposant, dans un évangile. */
const isSmallNumber = ({ text, sizeRatio = 1 }: PrayerRun): boolean =>
  sizeRatio < 0.8 && /^\s*\d+\s*$/u.test(text);
const isSaid = (run: PrayerRun): boolean => run.tone !== 'rubric' && !isSmallNumber(run);

/** Phrases d'un paragraphe en morceaux ; ceux en rouge sont des rubriques, et ne se disent pas. */
export function listRunUnits(place: string, runs: readonly PrayerRun[]): readonly SpokenUnit[] {
  return listTextSentences(joinRuns(runs)).flatMap((sentence) => {
    const said = sliceRuns(runs, sentence.start, sentence.end).filter(isSaid);
    return createUnits(formatPlace(place, sentence), joinRuns(said));
  });
}

/** Phrases d'un chapitre de livre : celles qu'on y touche. Ni numéros d'alinéa, ni phrases de Vigilia. */
export const listBookUnits = (lines: readonly BookLine[]): readonly SpokenUnit[] =>
  lines.flatMap((line, rank) => {
    const text = readLineText(line) ?? '';
    return listLineSentences(line, rank).flatMap((span) =>
      createUnits(formatSpan(span), text.slice(span.start, span.end)),
    );
  });

/** Vrai si un chapitre a de quoi lire : sa première phrase suffit à le dire. */
export const hasBookUnits = (lines: readonly BookLine[]): boolean =>
  lines.some((line) => listBookUnits([line]).length > 0);

/** Nom d'un paragraphe français dans sa page. */
export const nameFrenchParagraph = (block: string, rank: number): string => `${block}/${rank}`;

/** Première phrase d'un chapitre de livre à l'écran ; `null` : le début. @param top Ligne en haut de l'écran, et part passée. */
export function findFirstUnit(
  units: readonly SpokenUnit[],
  top: { readonly line: number; readonly part: number } | null,
): string | null {
  if (top === null || (top.line === 0 && top.part === 0)) return null;
  const spans = units.flatMap(({ key }) => readSpan(key) ?? []);
  const length = Math.max(0, ...spans.filter(({ line }) => line === top.line).map(({ end }) => end));
  const first = spans.find(
    ({ line, end }) => line > top.line || (line === top.line && end > top.part * length),
  );
  return first === undefined ? null : formatSpan(first);
}

type SpokenVerse = { readonly number: number; readonly text: string; readonly spoken?: string };

export const formatVerseKey = (place: string, verse: number): string => `${place}.${verse}`;

/** Versets d'un chapitre : la phrase d'une Bible est son verset, qu'on touche, qu'on garde et qu'on marque. */
export const listVerseUnits = (place: string, verses: readonly SpokenVerse[]): readonly SpokenUnit[] =>
  verses.flatMap(({ number, text, spoken }) => createUnits(formatVerseKey(place, number), spoken ?? text));

/** Verset lu dans ce chapitre ; `null` : aucun. */
export function findReadVerse(readKey: string | null, place: string): number | null {
  if (readKey === null || !readKey.startsWith(`${place}.`)) return null;
  const verse = readKey.slice(place.length + 1);
  return /^\d+$/u.test(verse) ? Number(verse) : null;
}

/** Phrase lue dans ce texte ; `null` : aucune. */
export function findReadSentence(readKey: string | null, place: string): Sentence | null {
  if (readKey === null || !readKey.startsWith(`${place}.`)) return null;
  const found = /^(\d+)\.(\d+)$/u.exec(readKey.slice(place.length + 1));
  return found === null ? null : { start: Number(found[1]), end: Number(found[2]) };
}

/** Marque la phrase lue dans un paragraphe. Aucun mot ne change. */
export function markReadRuns(runs: readonly PrayerRun[], sentence: Sentence | null): readonly PrayerRun[] {
  if (sentence === null) return runs;
  const { start, end } = sentence;
  return [
    ...sliceRuns(runs, 0, start),
    ...sliceRuns(runs, start, end).map((run) => ({ ...run, isRead: true })),
    ...sliceRuns(runs, end, joinRuns(runs).length),
  ];
}
