/** Découpe d'une phrase en jours, heures, rangs et mots de liaison. Pur. */
import { ANY_DAY, DAY_WORDS, EVERY_DAY, RANK_WORDS, WORKING_DAYS } from './vocabulary.ts';

/** Une heure écrite : « 16h30 », « 4:30 pm », « 17.45 Uhr », « godz. 18 ». */
const UNIT = String.raw`(?:heures?|h(?:s|rs)?|uhr|uur|ora(?:kor|tol|ig)?|oraig)`;
const HOUR = String.raw`(?<![\d.,:/-])(2[0-4]|[01]?\d)(?!\d)(?:\s?(?:heures?|h|uhr|uur|ora)\s?([0-5]\d)?(?!\w)|\s?[:.]\s?([0-5]\d))?\s?(a\.?m\.?|p\.?m\.?)?(?:\s?${UNIT}\b\.?)?`;
const EXACT_HOUR = new RegExp(`^${HOUR}$`, 'u');
const HAS_UNIT = /h|uhr|uur|ora/u;
const NOON = 'midi|noon|mediodia|meio-dia|mezzogiorno|mittag|poludnie|migdia|minuit|midnight';
const LINK =
  "jusqu'a|jusqu'au|au|a|as|al|alle|to|till?|until|through|thru|ate|hasta|bis|tot|do|fins|fins a|e|y|et|and|und|en|i|es";

const kinds = [
  ['rank', `\\b(?:${RANK_WORDS.map(([, words]) => words).join('|')})(?=\\s)`],
  ['every', `\\b(?:${EVERY_DAY})\\b`],
  ['working', `\\b(?:${WORKING_DAYS})\\b`],
  ['day', `\\b(?:${ANY_DAY})\\b`],
  ['noon', `\\b(?:${NOON})\\b`],
  ['hour', HOUR],
  ['link', `\\b(?:${LINK})\\b|-|&|,|/`],
] as const;
export type TokenKind = (typeof kinds)[number][0];
export type Token = {
  readonly kind: TokenKind;
  readonly text: string;
  readonly start: number;
  readonly end: number;
};

/** Tout ce que l'outil sait lire dans une phrase d'horaires. */
export const CLOCK_WORDS = new RegExp(kinds.map(([kind, words]) => `(?<${kind}>${words})`).join('|'), 'gu');

export function readTokens(text: string): Token[] {
  return [...text.matchAll(CLOCK_WORDS)].map((match) => {
    const kind = kinds.find(([name]) => match.groups?.[name] !== undefined)?.[0] ?? 'link';
    return { kind, text: match[0], start: match.index, end: match.index + match[0].length };
  });
}

export type Clock = {
  readonly hour: number;
  readonly minute: number;
  readonly half?: 'a' | 'p';
  /** Faux : un nombre seul, qui peut être une date ou un numéro. */
  readonly isSure: boolean;
};

export function readClock({ kind, text }: Token): Clock | null {
  if (kind === 'noon') return { hour: /minuit|midnight/u.test(text) ? 24 : 12, minute: 0, isSure: true };
  const match = EXACT_HOUR.exec(text.trim());
  if (match === null) return null;
  const [, hour, afterUnit, afterPoint, half] = match;
  const minute = Number(afterUnit ?? afterPoint ?? 0);
  if (Number(hour) === 24 && minute > 0) return null;
  const isSure = (afterUnit ?? afterPoint ?? half) !== undefined || HAS_UNIT.test(text);
  const own = half?.[0] as 'a' | 'p' | undefined;
  return { hour: Number(hour), minute, isSure, ...(own === undefined ? {} : { half: own }) };
}

export const countMinutes = ({ hour, minute, half: own }: Clock, half = own): number =>
  (half === undefined ? hour : (hour % 12) + (half === 'p' ? 12 : 0)) * 60 + minute;

const isWord = (words: string, text: string): boolean => new RegExp(`^(?:${words})$`, 'u').test(text);
export const readDay = (text: string): number =>
  DAY_WORDS.findIndex((words) => isWord(words.join('|'), text));
export const readRank = (text: string): number =>
  RANK_WORDS.find(([, words]) => isWord(words, text))?.[0] ?? 0;

/** « Terça, quarta e sexta-feira » : « quarta » y est le mercredi, pas « la quatrième ». */
const SHORT_WEEKDAY =
  /\b(segunda|terca|quarta|quinta|sexta)(?=(?:\s?[,/]\s?|\s(?:e|a|ate|as|-)\s)(?:segunda|terca|quarta|quinta|sexta|sabado|domingo))/gu;

/**
 * Prépare une phrase repliée : le tiret collé entre deux heures, la virgule des minutes en italien, et « entre 16h et 17h », qui va du
 * premier au second.
 */
export const spreadHours = (text: string): string =>
  text
    .replace(SHORT_WEEKDAY, '$1-feira')
    .replace(/\s?~\s?(?=\d)/gu, ' - ')
    .replace(/\b12(?:[:.]00)?\s?(noon|midi|mezzogiorno|mediodia)\b/gu, '$1')
    .replace(/\b(?:between|entre)\s(?=[^;,\n]{1,10}\s?-\s?\d)/gu, '')
    .replace(/\bgodz(?:\.|iny|ina)?\s?(?=\d)/gu, '')
    .replace(/\b(dalle|alle|ore|da|a)\s(?:le\s)?ore\s/gu, '$1 ')
    .replace(/\b((?:d?alle|ore)\s\d{1,2}),([0-5]\d)\b/gu, '$1.$2')
    .replace(
      /\b(?:between|entre|zwischen|tra|pomiedzy|tussen)\s([^;,\n]{1,14}?)\s(?:and|et|y|e|und|i|a|en)\s(?=(?:las |les |le |as )?\d)/gu,
      'from $1 to ',
    )
    .replace(/(\d\s?(?:h(?:\d\d)?|uhr|uur)|\d[:.]\d\d|\d\s?[ap]\.?m\.?)\s?-(?=\d)/gu, '$1 - ')
    .replace(/(^|[\s(])(\d{1,2})-(?=\d{1,2}\s?(?:h|uhr|uur|ora\w*|[ap]\.?m)\b)/gu, '$1$2 - ');
