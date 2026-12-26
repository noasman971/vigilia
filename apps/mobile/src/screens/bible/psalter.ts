/**
 * Psautier de la base, celui que l'office lit : un psaume, ses versets, et la façon de les citer. Module pur. Aucun mot
 * n'est changé ; les lignes sans numéro (« $ant », au psaume 94) ne sont pas des versets.
 */
import type { TextLookup } from '@vigilia/content-reader';
import { readPsalmFile } from '@vigilia/liturgy-engine';
import { parseMarkup, showOfficeSigns, spokenTextOf, type Piece } from '@vigilia/text-markup';

/** Dernier psaume. */
export const PSALM_COUNT = 150;

/** Verset tel que la base le coupe : un demi-verset (« 109:1b ») a sa ligne. */
export type PsalmVerse = {
  /** Rang de la ligne dans le psaume, depuis 0 : deux lignes peuvent avoir le même numéro. */
  readonly line: number;
  readonly number: number;
  /** Son numéro d'abord, puis son texte, avec ses signes. */
  readonly pieces: readonly Piece[];
  /** Texte seul, sans numéro, signe ni rubrique : pour le partager ou le citer. */
  readonly text: string;
  /** Ce que dit le lecteur d'écran. */
  readonly spoken: string;
};

const CONTEXT = { domain: 'horas', parentheses: 'rubric' } as const;
const SAID_KINDS: ReadonlySet<Piece['kind']> = new Set(['text', 'muteVowel']);

const readSaidText = (pieces: readonly Piece[]): string =>
  pieces
    .map((piece) => (SAID_KINDS.has(piece.kind) && 'text' in piece ? piece.text : ''))
    .join('')
    .replace(/\s+/gu, ' ')
    .trim();

/** « 109:1 » se montre « 1 » : le psaume est déjà nommé en tête. */
const dropPsalmNumber = (piece: Piece): Piece =>
  piece.kind === 'verseNumber' ? { ...piece, text: piece.text.replace(/^\d+:/, '') } : piece;

function readVerse(source: string, line: number): PsalmVerse | null {
  const number = /^\d+:(\d+)/.exec(source)?.[1];
  const [block] = showOfficeSigns(parseMarkup(source, CONTEXT));
  if (number === undefined || block === undefined) return null;
  const pieces = block.pieces.map(dropPsalmNumber);
  const spoken = spokenTextOf({ ...block, pieces });
  return { line, number: Number(number), pieces, text: readSaidText(pieces), spoken };
}

/** Lignes d'un psaume, telles que dans la base ; aucune s'il ne se lit pas. */
export function readPsalmLines(texts: TextLookup, psalm: number): readonly string[] {
  try {
    return readPsalmFile({ texts }, psalm)?.lines ?? [];
  } catch (error) {
    console.warn('Psaume illisible.', error);
    return [];
  }
}

/** Psaumes déjà lus, par base ouverte. */
const readPsalms = new WeakMap<TextLookup, Map<number, readonly PsalmVerse[]>>();

/** Versets d'un psaume, dans l'ordre ; aucun s'il ne se lit pas. */
export function readPsalm(texts: TextLookup, psalm: number): readonly PsalmVerse[] {
  const known = readPsalms.get(texts) ?? new Map<number, readonly PsalmVerse[]>();
  readPsalms.set(texts, known);
  const kept = known.get(psalm);
  if (kept !== undefined) return kept;
  const verses = readPsalmLines(texts, psalm).flatMap((source, line) => readVerse(source, line) ?? []);
  known.set(psalm, verses);
  return verses;
}

/** « Psaume 109 ». */
export const namePsalm = (psalm: number): string => `Psaume ${psalm}`;

/** « Psaume 109, 1-3 et 5 ». Sans numéro, le psaume entier. */
export function formatReference(psalm: number, numbers: readonly number[]): string {
  const ranges: { first: number; last: number }[] = [];
  for (const number of [...new Set(numbers)].sort((one, other) => one - other)) {
    const range = ranges.at(-1);
    if (range?.last === number - 1) range.last = number;
    else ranges.push({ first: number, last: number });
  }
  if (ranges.length === 0) return namePsalm(psalm);
  const words = ranges.map(({ first, last }) => (first === last ? `${first}` : `${first}-${last}`));
  const last = words.pop();
  return `${namePsalm(psalm)}, ${words.length === 0 ? last : `${words.join(', ')} et ${last}`}`;
}

/** Versets choisis, dans l'ordre du psaume. */
export const pickVerses = (verses: readonly PsalmVerse[], lines: readonly number[]): readonly PsalmVerse[] =>
  verses.filter(({ line }) => lines.includes(line));

/** Texte et référence de versets, à partager. */
export function quoteVerses(psalm: number, verses: readonly PsalmVerse[]): string {
  const text = verses.map((verse) => verse.text).join(' ');
  const reference = formatReference(
    psalm,
    verses.map(({ number }) => number),
  );
  return `« ${text} »\n${reference}`;
}
