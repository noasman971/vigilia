/**
 * Marques au milieu d'une ligne. Une fonction par marque ; le caractère qui l'ouvre dit laquelle appeler.
 * Une forme qu'aucune ne reconnaît reste du texte : rien ne disparaît sans être nommé.
 */
import { INLINE_RUBRIC } from './conventions.ts';
import type { MarkName, ParenthesesMeaning, Piece, TextPieceKind } from './markup-types.ts';

/** Ce qu'on sait déjà de la ligne. */
export interface InlineOptions {
  readonly parentheses: ParenthesesMeaning;
  /** Nature du texte sans marque ; « text » par défaut. */
  readonly base?: 'text' | 'rubric';
  /** Texte d'une Passion : `J.`, `C.`, `S.` y sont les trois voix. */
  readonly isPassion?: boolean;
  /** Ligne de verset : « R. » peut suivre sur la même ligne (litanies). */
  readonly hasDialogueSigns?: boolean;
}

interface Reading {
  readonly pieces: readonly Piece[];
  /** Position qui suit la marque. */
  readonly end: number;
}

type InlineReader = (source: string, start: number, options: InlineOptions) => Reading | null;

const ENTITIES: Readonly<Record<string, string>> = { '&Alpha;': 'Α', '&Omega;': 'Ω', '&Psi;': 'Ψ' };

/** Texte reconnu par un motif collant (`y`) à cette position, ou `null`. */
function matchAt(pattern: RegExp, source: string, start: number): string | null {
  pattern.lastIndex = start;
  return pattern.exec(source)?.[0] ?? null;
}

const readPiece = (piece: Piece, start: number): Reading => ({
  pieces: [piece],
  end: start + piece.raw.length,
});

const makeMark = (mark: MarkName, raw: string): Piece => ({ kind: 'mark', mark, raw });

/** Lecteur d'une marque qui ne se montre pas. */
const createMarkReader =
  (pattern: RegExp, mark: MarkName): InlineReader =>
  (source, start) => {
    const raw = matchAt(pattern, source, start);
    return raw === null ? null : readPiece(makeMark(mark, raw), start);
  };

/** Lecteur d'un signe d'un seul caractère. */
const createSymbolReader =
  (kind: TextPieceKind, text: string): InlineReader =>
  (source, start) =>
    readPiece({ kind, text, raw: source.charAt(start) }, start);

/** Contenu placé entre deux délimiteurs, eux-mêmes gardés en marques ; `null` s'il n'est pas fermé. */
function readEnclosed(
  source: string,
  start: number,
  delimiters: { readonly open: string; readonly close: string; readonly mark: MarkName },
  splitInner: (inner: string) => readonly Piece[],
): Reading | null {
  const { open, close, mark } = delimiters;
  if (!source.startsWith(open, start)) return null;
  const innerEnd = source.indexOf(close, start + open.length);
  if (innerEnd < 0) return null;
  const inner = splitInner(source.slice(start + open.length, innerEnd));
  return { pieces: [makeMark(mark, open), ...inner, makeMark(mark, close)], end: innerEnd + close.length };
}

/** `&#509;`, `&Alpha;` : la base garde l'entité, on montre la lettre. Une entité inconnue reste visible. */
const readEntity: InlineReader = (source, start, { base = 'text' }) => {
  const raw = matchAt(/&(?:#\d+|\w+);/y, source, start);
  if (raw === null) return null;
  const text = raw.startsWith('&#') ? String.fromCodePoint(Number(raw.slice(2, -1))) : ENTITIES[raw];
  return text === undefined ? null : readPiece({ kind: base, text, raw }, start);
};

/** `<<…>>` : rubrique, sauf « <<N.>> », un nom que le moteur a mis entre ces signes comme DO. */
const readInlineRubric: InlineReader = (source, start, options) =>
  readEnclosed(source, start, { ...INLINE_RUBRIC, mark: 'delimiter' }, (inner) =>
    inner === 'N.'
      ? [{ kind: 'name', person: 'unspecified', raw: inner }]
      : splitInline(inner, { ...options, base: 'rubric' }),
  );

/** `/:…:/` : rubrique en petit, à l'office surtout, ou la marque de reprise de l'antienne (« /:‡:/ »). */
const readSmallRubric: InlineReader = (source, start) =>
  readEnclosed(source, start, { open: '/:', close: ':/', mark: 'delimiter' }, (inner) => [
    { kind: inner === '‡' ? 'resumption' : 'rubric', text: inner, raw: inner },
  ]);

/** `%…%` : lien de DO vers une autre page. Le texte reste, le lien non. */
const readLink: InlineReader = (source, start, { base = 'text' }) =>
  readEnclosed(source, start, { open: '%', close: '%', mark: 'link' }, (inner) => [
    { kind: base, text: inner, raw: inner },
  ]);

/** Fin de la parenthèse ouverte en `start`, ou -1 : une parenthèse peut en contenir une autre. */
export function findClosingParenthesis(source: string, start: number): number {
  let depth = 0;
  for (let index = start; index < source.length; index++) {
    if (source[index] === '(') depth++;
    else if (source[index] === ')' && --depth === 0) return index;
  }
  return -1;
}

/** Numéro de verset, alléluia pascal, variante ou rubrique. Une parenthèse dite reste du texte. */
const readParenthesis: InlineReader = (source, start, options) => {
  if (options.base === 'rubric') return null;
  const number = matchAt(/\((?:\d+:)?\d+[a-z]?\)\s*/y, source, start);
  if (number !== null)
    return readPiece({ kind: 'verseNumber', text: number.trim().slice(1, -1), raw: number }, start);
  const end = findClosingParenthesis(source, start);
  if (end < 0) return null;
  const raw = source.slice(start, end + 1);
  const inner = raw.slice(1, -1);
  if (/^(?:T\. ?P\. ?)?Allel/i.test(inner)) return readPiece({ kind: 'paschal', text: raw, raw }, start);
  if (options.parentheses === 'said') return null;
  if (/^(?:vel|seu) /.test(inner)) return readPiece({ kind: 'alternative', text: raw, raw }, start);
  const pieces = splitInline(inner, { ...options, base: 'rubric' });
  return { pieces: [makeMark('delimiter', '('), ...pieces, makeMark('delimiter', ')')], end: end + 1 };
};

/** Croix seulement si elle est seule entre deux espaces, comme DO (`setcross`) : « a+b » reste du texte. */
const readCross: InlineReader = (source, start) => {
  const raw = matchAt(/\+{1,3}/y, source, start) ?? '';
  const isAlone =
    /^\s?$/.test(source.charAt(start - 1)) && /^[\s,;:]?$/.test(source.charAt(start + raw.length));
  if (!isAlone) return null;
  const cross = raw === '+' ? 'single' : raw === '++' ? 'triple' : 'thumb';
  return readPiece({ kind: 'cross', cross, raw }, start);
};

/** `N.p` le pape, `N.b` l'évêque, « N. » non précisé. Précédé d'un point (« D.N. »), ce n'est pas un nom. */
const readName: InlineReader = (source, start, { base = 'text' }) => {
  if (/[\p{L}.]/u.test(source.charAt(start - 1))) return null;
  const known = matchAt(/N\.[pb](?!\p{L})/uy, source, start);
  if (known !== null)
    return readPiece({ kind: 'name', person: known === 'N.p' ? 'pope' : 'bishop', raw: known }, start);
  if (base === 'rubric') return null;
  const unspecified = matchAt(/N\.(?!\p{L})/uy, source, start);
  return unspecified === null
    ? null
    : readPiece({ kind: 'name', person: 'unspecified', raw: unspecified }, start);
};

/**
 * Voix de la Passion ; « J.Quid » du mercredi saint n'a pas d'espace. Ailleurs, « S. » dans une ligne est
 * « Sancti » : on n'y touche pas.
 */
const readSpeaker: InlineReader = (source, start, options) => {
  if (!options.isPassion || options.base === 'rubric') return null;
  if (!/^\s?$/.test(source.charAt(start - 1))) return null;
  const raw = matchAt(/[JCS]\.(?:\s|(?=\p{Lu}\p{Ll}))/uy, source, start);
  if (raw === null) return null;
  const speaker = raw.startsWith('J') ? 'christ' : raw.startsWith('C') ? 'chronicler' : 'others';
  return readPiece({ kind: 'speaker', speaker, raw }, start);
};

/** « V. Sancta María. R. Ora pro nobis. » : ℣ ou ℟ après le début de la ligne. */
const readSign: InlineReader = (source, start, options) => {
  if (!options.hasDialogueSigns || options.base === 'rubric') return null;
  if (!/\s/.test(source.charAt(start - 1))) return null;
  const raw = matchAt(/[RV]\.\s+(?=\p{Lu})/uy, source, start);
  if (raw === null) return null;
  return readPiece({ kind: 'sign', sign: raw.startsWith('R') ? 'response' : 'versicle', raw }, start);
};

/** `[e]`, `[æ]`, `[um]` : voyelle écrite mais non chantée. */
const readMuteVowel: InlineReader = (source, start) => {
  const raw = matchAt(/\[[æaeiou]m?\]/y, source, start);
  return raw === null ? null : readPiece({ kind: 'muteVowel', text: raw.slice(1, -1), raw }, start);
};

const READERS: Readonly<Record<string, InlineReader>> = {
  '`': createMarkReader(/`/y, 'backtick'),
  // « pacis.wait10 (Jungit » : l'espace qui suit est alors la seule entre les deux mots.
  w: createMarkReader(/(?<=\s)wait\d+\s*|wait\d+/y, 'wait'),
  '{': createMarkReader(/\{:.*?:\}/y, 'chant'),
  ';': createMarkReader(/;;.*$/y, 'psalmPointer'),
  '*': createSymbolReader('asterisk', '*'),
  '†': createSymbolReader('flexa', '†'),
  '§': createSymbolReader('flexa', '†'),
  '‡': createSymbolReader('mediant', '‡'),
  '&': readEntity,
  '<': readInlineRubric,
  '/': readSmallRubric,
  '%': readLink,
  '(': readParenthesis,
  '+': readCross,
  '[': readMuteVowel,
  N: readName,
  J: readSpeaker,
  C: readSpeaker,
  S: readSpeaker,
  R: readSign,
  V: readSign,
};

/** Un caractère qui peut ouvrir une marque. Les autres se sautent d'un coup : le temps reste linéaire. */
const MARK_START = new RegExp(`[${Object.keys(READERS).join('')}]`, 'g');

function findMarkStart(source: string, from: number): number {
  MARK_START.lastIndex = from;
  return MARK_START.exec(source)?.index ?? source.length;
}

/**
 * Découpe une ligne, préfixe déjà ôté, en pièces.
 * @param source Ligne ou partie de ligne.
 * @param options Sens des parenthèses, nature de la ligne.
 * @returns Pièces dont la suite des `raw` redonne `source`.
 */
export function splitInline(source: string, options: InlineOptions): Piece[] {
  const pieces: Piece[] = [];
  let plainStart = 0;
  const pushPlainUntil = (end: number) => {
    const raw = source.slice(plainStart, end);
    if (raw !== '') pieces.push({ kind: options.base ?? 'text', text: raw, raw });
  };
  let position = findMarkStart(source, 0);
  while (position < source.length) {
    const reading = READERS[source.charAt(position)]?.(source, position, options) ?? null;
    if (reading === null) {
      position = findMarkStart(source, position + 1);
      continue;
    }
    pushPlainUntil(position);
    pieces.push(...reading.pieces);
    plainStart = reading.end;
    position = findMarkStart(source, plainStart);
  }
  pushPlainUntil(source.length);
  return pieces;
}
