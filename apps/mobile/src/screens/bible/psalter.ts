/**
 * Psautier latin de la base de contenu, celui que l'office lit : un psaume et ses versets. Module pur. Aucun mot n'est
 * changé ; les lignes sans numéro (« $ant », au psaume 94) ne sont pas des versets.
 */
import type { TextLookup } from '@vigilia/content-reader';
import { readPsalmFile } from '@vigilia/liturgy-engine';
import { parseMarkup, showOfficeSigns, spokenTextOf, type Piece } from '@vigilia/text-markup';
import type { ReadVerse } from './shelf.ts';

/** Dernier psaume. */
export const PSALM_COUNT = 150;

const CONTEXT = { domain: 'horas', parentheses: 'rubric' } as const;
const SAID_KINDS: ReadonlySet<Piece['kind']> = new Set(['text', 'muteVowel']);
const SPACE_BETWEEN: Piece = { kind: 'text', text: ' ', raw: ' ' };

const joinSaid = (parts: readonly string[]): string => parts.join(' ').replace(/\s+/gu, ' ').trim();

const readSaidText = (pieces: readonly Piece[]): string =>
  pieces.map((piece) => (SAID_KINDS.has(piece.kind) && 'text' in piece ? piece.text : '')).join('');

/** Numéro du verset d'une ligne, « 109:1b » ; `null` si elle n'en a pas. */
function readLineNumber(line: string): number | null {
  const number = /^\d+:(\d+)/.exec(line)?.[1];
  return number === undefined ? null : Number(number);
}

/** Lignes d'un psaume, telles que dans la base ; aucune s'il ne se lit pas. */
function readPsalmLines(texts: TextLookup, psalm: number): readonly string[] {
  try {
    return readPsalmFile({ texts }, psalm)?.lines ?? [];
  } catch (error) {
    console.warn('Psaume illisible.', error);
    return [];
  }
}

/** Numéro de verset de chaque ligne d'un psaume : la première réserve des marques comptait en lignes. */
export const listLineNumbers = (texts: TextLookup, psalm: number): readonly (number | null)[] =>
  readPsalmLines(texts, psalm).map(readLineNumber);

/** Verset et ses lignes : la base en donne deux à un verset long (« 109:1a », « 109:1b »). */
type VerseLines = { readonly number: number; readonly lines: string[] };

function groupLines(texts: TextLookup, psalm: number): readonly VerseLines[] {
  const verses: VerseLines[] = [];
  for (const line of readPsalmLines(texts, psalm)) {
    const number = readLineNumber(line);
    if (number === null) continue;
    const last = verses.at(-1);
    if (last?.number === number) last.lines.push(line);
    else verses.push({ number, lines: [line] });
  }
  return verses;
}

/** « 109:1 » se montre « 1 », une fois par verset : le psaume est déjà nommé en tête. */
function readLine(line: string, isFirst: boolean) {
  const [block] = showOfficeSigns(parseMarkup(line, CONTEXT));
  if (block === undefined) return { pieces: [], spoken: '' };
  const pieces = block.pieces.flatMap((piece): readonly Piece[] => {
    if (piece.kind !== 'verseNumber') return [piece];
    return isFirst ? [{ ...piece, text: piece.text.replace(/^\d+:/, '') }] : [];
  });
  return { pieces, spoken: spokenTextOf({ ...block, pieces }) };
}

function readVerse({ number, lines }: VerseLines): ReadVerse {
  const read = lines.map((line, index) => readLine(line, index === 0));
  return {
    number,
    text: joinSaid(read.map(({ pieces }) => readSaidText(pieces))),
    endsParagraph: false,
    pieces: read.flatMap(({ pieces }, index) => (index === 0 ? pieces : [SPACE_BETWEEN, ...pieces])),
    spoken: joinSaid(read.map(({ spoken }) => spoken)),
  };
}

/** Psaumes déjà lus, par base ouverte. */
const readPsalms = new WeakMap<TextLookup, Map<number, readonly ReadVerse[]>>();

/** Versets d'un psaume, dans l'ordre ; aucun s'il ne se lit pas. */
export function readPsalm(texts: TextLookup, psalm: number): readonly ReadVerse[] {
  const known = readPsalms.get(texts) ?? new Map<number, readonly ReadVerse[]>();
  readPsalms.set(texts, known);
  const kept = known.get(psalm);
  if (kept !== undefined) return kept;
  const verses = groupLines(texts, psalm).map(readVerse);
  known.set(psalm, verses);
  return verses;
}

/**
 * Versets d'un psaume pour y chercher des mots, bien plus vite lus : sans leurs numéros, « 109:1a », ni les rubriques entre
 * parenthèses, « (8) », « (Teth) », « (fit reverentia) », qui ne sont pas du texte.
 */
export const readPsalmSources = (texts: TextLookup, psalm: number) =>
  groupLines(texts, psalm).map(({ number, lines }) => ({
    number,
    text: lines.join(' ').replace(/\([^)]*\)|\d+[a-z]?/g, ' '),
  }));
