/**
 * Références à la Bible écrites dans un texte : « (Matth. V, 3) », « I Cor. XV, 3 et 4 », « Rom 13:11-14 ». Ne lit que ce qui est
 * écrit : un nom qui peut dire deux livres, « Ibid. », ou un chapitre sans son livre ne donnent rien. Pur ; le texte ne change pas.
 */
import { findBibleBook, foldName, isKnownName, type BibleBookKey } from './bible-names.ts';

export type ScriptureReference = {
  /** Places dans le texte, sans la parenthèse. */
  readonly start: number;
  readonly end: number;
  readonly book: BibleBookKey;
  /** Numéros tels qu'ils sont écrits : ceux de la Vulgate, dans le missel et les vieux livres. */
  readonly chapter: number;
  /** `null` : le chapitre entier. */
  readonly verse: number | null;
  /** Dernier verset de la première suite, « 11-14 » ; sinon `verse`. */
  readonly lastVerse: number | null;
};

/** Ce qui ressemble à une référence sans se lire avec certitude. */
export type UnreadReference = { readonly start: number; readonly end: number; readonly name: string };

export type ReadReferences = {
  readonly read: readonly ScriptureReference[];
  readonly unread: readonly UnreadReference[];
};

const RANK = '(?<rank>[1-4]|I{1,3}|IV)(?:\\.|ʳᵉ|ᵉ|re|er|e)?\\s?';
const NAME = '(?<name>\\p{Lu}[\\p{L}\\p{M}]*)';
const CHAPTER = '(?<chapter>[IVXLC]+|[ivxlc]+|\\d{1,3})';
/** « 3 », « 3-5 », « 3, 4 et 6 » ; un nombre suivi d'une virgule et d'un autre chapitre s'arrête avant lui. */
const VERSES = '(?<verse>\\d{1,3})(?<rest>(?:\\s?(?:[-–,]|et)\\s?\\d{1,3}(?![\\d,:]*\\s?\\p{Lu}))*)';
const REFERENCE = new RegExp(
  `(?<![\\p{L}\\p{M}\\d])(?:${RANK})?${NAME}\\.?,?\\s?(?:[Cc]h(?:ap)?\\.,?\\s?|[Cc]\\.\\s?)?${CHAPTER}(?![\\p{L}\\p{M}\\d])` +
    `(?:\\s?[,.:]\\s?(?:v(?:\\.|ers?\\.|erset)?\\s?)?${VERSES})?`,
  'gu',
);
/** Un autre chapitre du même livre, dans la même parenthèse : « ; VI, 20 », « et 12:3 ». */
const NEXT_CHAPTER = new RegExp(`^\\s?(?:;|et)\\s?(?<chapter>[IVXLC]+|\\d{1,3})\\s?[,.:]\\s?${VERSES}`, 'u');

const RANKS: Readonly<Record<string, number>> = { I: 1, II: 2, III: 3, IV: 4 };
const NUMERALS: Readonly<Record<string, number>> = { i: 1, v: 5, x: 10, l: 50, c: 100 };

/** « XIV » : 14 ; `null` si ce n'est pas un nombre bien écrit. */
export function readRoman(text: string): number | null {
  const values = [...text.toLowerCase()].map((letter) => NUMERALS[letter] ?? 0);
  const total = values.reduce(
    (sum, value, index) => sum + (value < (values[index + 1] ?? 0) ? -value : value),
    0,
  );
  return total > 0 && writeRoman(total) === text.toLowerCase() ? total : null;
}

const STEPS = [
  [100, 'c'],
  [90, 'xc'],
  [50, 'l'],
  [40, 'xl'],
  [10, 'x'],
  [9, 'ix'],
  [5, 'v'],
  [4, 'iv'],
  [1, 'i'],
] as const;

function writeRoman(value: number): string {
  let rest = value;
  let text = '';
  for (const [step, letters] of STEPS) {
    while (rest >= step) {
      text += letters;
      rest -= step;
    }
  }
  return text;
}

const readNumber = (text: string): number | null => (/^\d/u.test(text) ? Number(text) : readRoman(text));

/** Dernier verset d'une suite « 11-14 » ; après une virgule, les versets ne se suivent peut-être pas. */
function readLastVerse(verse: number, rest: string): number {
  const last = Number(/^\s?[-–]\s?(\d+)/u.exec(rest)?.[1] ?? verse);
  return last > verse ? last : verse;
}

const isInParentheses = (text: string, place: number): boolean =>
  text.lastIndexOf('(', place) > text.lastIndexOf(')', place);

type Found = {
  readonly index: number;
  readonly text: string;
  readonly groups: Readonly<Record<string, string | undefined>>;
};

/** « V, 3. Joh. X » : ce chiffre est le verset d'avant, pas le numéro du livre. */
const isRank = (text: string, index: number): boolean =>
  !/[IVXLCivxlc\d]\s?[,.:–-]\s?$/u.test(text.slice(0, index));

function describe(
  text: string,
  { index, text: found, groups }: Found,
): ScriptureReference | UnreadReference | null {
  const { rank = '', name = '', chapter = '', verse, rest = '' } = groups;
  const hasRank = rank !== '' && isRank(text, index);
  const start = rank === '' || hasRank ? index : text.indexOf(name, index + rank.length);
  const end = index + found.length;
  if (!isKnownName(name)) return null;
  // Un chapitre sans verset, hors d'une parenthèse : « Luc XV » peut nommer un homme et un siècle.
  if (verse === undefined && !isInParentheses(text, index)) return null;
  const book = findBibleBook(name, hasRank ? (RANKS[rank] ?? Number(rank)) : null);
  const number = readNumber(chapter);
  if (book === null || number === null) return { start, end, name: foldName(name) };
  const first = verse === undefined ? null : Number(verse);
  return {
    ...{ start, end, book, chapter: number, verse: first },
    lastVerse: first === null ? null : readLastVerse(first, rest),
  };
}

/** Chapitres qui suivent une référence lue, dans la même parenthèse. */
function readNextChapters(text: string, first: ScriptureReference): readonly ScriptureReference[] {
  const next: ScriptureReference[] = [];
  if (!isInParentheses(text, first.start) || first.verse === null) return next;
  let place = first.end;
  for (;;) {
    const found = NEXT_CHAPTER.exec(text.slice(place));
    const { chapter = '', verse = '', rest = '' } = found?.groups ?? {};
    const number = readNumber(chapter);
    if (found === null || number === null) return next;
    const end = place + found[0].length;
    const start = place + found[0].indexOf(chapter);
    next.push({
      start,
      end,
      book: first.book,
      chapter: number,
      verse: Number(verse),
      lastVerse: readLastVerse(Number(verse), rest),
    });
    place = end;
  }
}

/** Références d'un texte, dans l'ordre. */
export function readReferences(text: string): ReadReferences {
  const read: ScriptureReference[] = [];
  const unread: UnreadReference[] = [];
  REFERENCE.lastIndex = 0;
  for (let found = REFERENCE.exec(text); found !== null; found = REFERENCE.exec(text)) {
    const reference = describe(text, { index: found.index, text: found[0], groups: found.groups ?? {} });
    if (reference === null) {
      // « Voyez Matth. V, 3 » : le premier mot n'est pas un livre, le suivant peut l'être.
      REFERENCE.lastIndex = found.index + 1;
      continue;
    }
    if (!('book' in reference)) {
      unread.push(reference);
      continue;
    }
    const next = readNextChapters(text, reference);
    read.push(reference, ...next);
    REFERENCE.lastIndex = next.at(-1)?.end ?? reference.end;
  }
  return { read, unread };
}
