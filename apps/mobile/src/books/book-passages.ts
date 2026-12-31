/** Passages d'un chapitre : leurs places, leur texte mot pour mot, et ce qu'il faut dire avec eux. Pur. */
import type { BookDocument, BookLine } from '@vigilia/content-schema';
import { nameInBook, readLineText } from './book-texts.ts';
import { listSentences } from './sentences.ts';

/** Passage d'un alinéa, en caractères de `readLineText`. `end` : première place après lui. */
export type TextSpan = { readonly line: number; readonly start: number; readonly end: number };

/** « 4.120.180 » : la clé d'une phrase choisie, et sa forme dans une adresse. */
export const formatSpan = ({ line, start, end }: TextSpan): string => `${line}.${start}.${end}`;

export function readSpan(text: string): TextSpan | null {
  const found = /^(\d{1,6})\.(\d{1,6})\.(\d{1,6})$/u.exec(text);
  if (found === null) return null;
  const [line = 0, start = 0, end = 0] = found.slice(1).map(Number);
  return end > start ? { line, start, end } : null;
}

const compareSpans = (one: TextSpan, other: TextSpan): number =>
  one.line - other.line || one.start - other.start;

export const sortSpans = (spans: readonly TextSpan[]): readonly TextSpan[] => [...spans].sort(compareSpans);

/** Vrai si ces passages sont tous dans le texte. */
export const areInText = (lines: readonly BookLine[], spans: readonly TextSpan[]): boolean =>
  spans.length > 0 && spans.every(({ line, end }) => end <= (readLineText(lines[line])?.length ?? 0));

/** Phrases d'un alinéa ; aucune dans une phrase de Vigilia. */
export function listLineSentences(line: BookLine | undefined, rank: number): readonly TextSpan[] {
  const text = readLineText(line);
  return text === null ? [] : listSentences(text).map((sentence) => ({ line: rank, ...sentence }));
}

/** Vrai si rien du livre n'est passé entre ces deux passages, d'un alinéa à l'autre. */
function areNeighbours(lines: readonly BookLine[], one: TextSpan, next: TextSpan): boolean {
  if (listLineSentences(lines[one.line], one.line).some(({ start }) => start >= one.end)) return false;
  if (listLineSentences(lines[next.line], next.line).some(({ end }) => end <= next.start)) return false;
  return lines
    .slice(one.line + 1, next.line)
    .every((line) => readLineText(line) !== null && listLineSentences(line, 0).length === 0);
}

/** Ce qui va entre deux passages : le blanc du livre, un alinéa neuf, ou « […] » là où le lecteur en a passé. */
function describeGap(lines: readonly BookLine[], one: TextSpan, next: TextSpan): string {
  if (one.line === next.line) {
    const between = (readLineText(lines[one.line]) ?? '').slice(one.end, next.start);
    return /^\s*$/u.test(between) ? between : ' […] ';
  }
  return areNeighbours(lines, one, next) ? '\n' : ' […] ';
}

/** Texte de ces passages, dans l'ordre du livre. */
export const joinPassages = (lines: readonly BookLine[], spans: readonly TextSpan[]): string =>
  sortSpans(spans).reduce((text, span, index, sorted) => {
    const previous = sorted[index - 1];
    const words = (readLineText(lines[span.line]) ?? '').slice(span.start, span.end);
    return previous === undefined ? words : `${text}${describeGap(lines, previous, span)}${words}`;
  }, '');

export type BookSource = {
  readonly author: string;
  readonly title: string;
  /** « Livre premier, chapitre II » ; vide si le livre n'a qu'un chapitre. */
  readonly place: string;
  /** « Traduction : Louis Moreau » ; `null` : écrit en français. */
  readonly translation: string | null;
  /** Ce que la licence demande de dire (`readBookCredit`) ; vide : rien. */
  readonly credit: string;
};

export function describeSource(book: BookDocument, chapter: string, credit: string): BookSource {
  const full = nameInBook(book, chapter);
  return {
    ...{ author: book.author, title: book.title, credit },
    place: full === book.title ? '' : full.slice(book.title.length + 2),
    translation: book.translator === null ? null : `Traduction : ${book.translator}`,
  };
}

const isWritten = (line: string | null): line is string => line !== null && line !== '';

/** Texte à copier ou à envoyer : le passage, puis l'auteur, le titre, le chapitre, le traducteur, et la licence si elle le demande. */
export const quotePassage = (
  text: string,
  { author, title, place, translation, credit }: BookSource,
): string =>
  [`« ${text} »`, [author, title, place].filter(isWritten).join(', '), translation, credit]
    .filter(isWritten)
    .join('\n');

/** Les mêmes mots au bas d'une image, sans l'adresse de la licence : elle ne s'y toucherait pas. */
export const describeCardCredit = ({ place, translation, credit }: BookSource): string =>
  [place, translation, credit.replace(/ \(https?:[^)]*\)/gu, '')].filter(isWritten).join('. ');
