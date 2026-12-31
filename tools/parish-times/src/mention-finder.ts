/** Trouve, dans les lignes d'une page, ce qui parle de confession, et en lit les heures. */
import { createHash } from 'node:crypto';
import { readClock, readTokens, spreadHours } from './clock-words.ts';
import { fold } from './fold.ts';
import { removePersonalWords } from './personal-words.ts';
import { readTimes } from './time-reader.ts';
import type { Mention, PageLine } from './types.ts';
import { CONFESSION, DAY, OTHER_SERVICE, QUALIFIER, RELATIVE, RESERVATIONS } from './vocabulary.ts';

/** Lignes lues sous un titre ; une ligne plus longue n'est pas un titre ; longueur gardée d'un passage. */
const LIMITS = { block: 14, title: 70, text: 900 } as const;

export const makeFingerprint = (text: string): string =>
  createHash('sha256').update(fold(text).replace(/\s+/gu, ' ').trim()).digest('hex').slice(0, 24);

/** Repli dont chaque lettre garde sa place : « œ » et « ß » en feraient deux, et décaleraient les coupes. */
const foldInPlace = (text: string): string =>
  Array.from({ length: text.length }, (_, at) => fold(text.charAt(at)).charAt(0) || ' ').join('');

const isUseful = (text: string): boolean => /\d/u.test(text) || DAY.test(fold(text));

/** Autre rendez-vous de la paroisse, sauf « avant la messe ». @returns où il commence ; -1 : aucun. */
function findOtherService(text: string, from = 0): number {
  const match = OTHER_SERVICE.exec(text.slice(from));
  if (match === null) return -1;
  const before = text.slice(0, from + match.index);
  return RELATIVE.test(before.slice(-32).split(/[.;]/u).at(-1) ?? '') ? -1 : from + match.index;
}

const hasTimes = (line: string): boolean => {
  const text = spreadHours(fold(line));
  return (
    DAY.test(text) ||
    readTimes(line).rules.length > 0 ||
    readTokens(text).some(
      (token) => token.kind === 'noon' || (token.kind === 'hour' && readClock(token)?.isSure),
    )
  );
};

/** Vrai si une ligne nomme une des églises du site : les heures d'après sont à elle. */
type IsPlace = (line: string) => boolean;

/** Après des heures, une ligne qui n'en a pas et n'y change rien (une adresse, un lien, le service suivant) ferme le bloc. */
function dropRest(block: readonly string[], isPlace: IsPlace): string[] {
  let hasSeenTimes = false;
  for (const [at, line] of block.entries()) {
    if (hasTimes(line)) hasSeenTimes = true;
    else if (hasSeenTimes && !isPlace(line)) {
      const text = spreadHours(fold(line));
      if (!QUALIFIER.test(text) && !RESERVATIONS.some(([pattern]) => pattern.test(text)))
        return block.slice(0, at);
    }
  }
  return [...block];
}

/** Lignes sous un titre, jusqu'au prochain titre ou au prochain service. */
function readBlock(lines: readonly PageLine[], at: number, isPlace: IsPlace): string[] {
  const block: string[] = [];
  for (const { text, isHeading } of lines.slice(at + 1, at + 1 + LIMITS.block)) {
    const folded = fold(text);
    if (isHeading || CONFESSION.test(folded) || findOtherService(folded) >= 0) break;
    block.push(text);
  }
  return dropRest(block, isPlace);
}

type Passage = {
  /** Mots d'avant, sur la même ligne : ils peuvent dire le jour. */
  readonly before: string;
  readonly title: string;
  readonly block: readonly string[];
  readonly isShared: boolean;
};

const lastDay = (text: string): string =>
  [...fold(text).matchAll(new RegExp(DAY.source, 'gu'))].at(-1)?.[0] ?? '';

/** « Dimanche 8h (confessions 7h30) » : seule la parenthèse parle des confessions, et le jour est devant. */
function readParenthesis(line: string, start: number): Passage | null {
  if (!/\(\s*$/u.test(line.slice(0, start))) return null;
  const inside = /^[^()]*\d[^()]*\)/u.exec(line.slice(start))?.[0];
  if (inside === undefined) return null;
  return { before: lastDay(line.slice(0, start)), title: '', block: [inside.slice(0, -1)], isShared: false };
}

function readPassage(
  lines: readonly PageLine[],
  at: number,
  { start, length }: { readonly start: number; readonly length: number },
  isPlace: IsPlace,
): Passage | null {
  const { text: line, isHeading } = lines[at] as PageLine;
  const inside = readParenthesis(line, start);
  if (inside !== null) return inside;
  const folded = foldInPlace(line);
  const stop = findOtherService(folded, start + length);
  const own = line.slice(start, stop < 0 ? undefined : stop);
  const ahead = line.slice(0, start);
  if (isUseful(own) || (isUseful(ahead) && /\d/u.test(own))) {
    // « Messe dimanche 10h. Confessions samedi » : ce qui précède le service voisin ne compte pas.
    const other = [...foldInPlace(ahead).matchAll(new RegExp(OTHER_SERVICE.source, 'gu'))].at(-1)?.index;
    const before = other === undefined ? ahead : ahead.slice(other);
    return { before, title: '', block: [own], isShared: before !== ahead };
  }
  if (!isHeading && line.length >= LIMITS.title) return null;
  return { before: '', title: line, block: readBlock(lines, at, isPlace), isShared: false };
}

function describePassage({ before, title, block, isShared }: Passage, heading: string): Mention {
  const { rules, doubts } = readTimes(block.join(' ; '), before);
  const text = removePersonalWords(
    [before.trim(), title, ...block].filter((words) => words !== '').join('\n'),
  ).slice(0, LIMITS.text);
  const shared = isShared && rules.length > 0 ? ['ligne partagée avec un autre service'] : [];
  return { text, heading, rules, doubts: [...doubts, ...shared], fingerprint: makeFingerprint(text) };
}

/** Toutes les mentions de confession d'une page, une fois chacune. */
export function findMentions(lines: readonly PageLine[], isPlace: IsPlace = () => false): Mention[] {
  const found = new Map<string, Mention>();
  let heading = '';
  for (let at = 0; at < lines.length; at++) {
    const line = lines[at] as PageLine;
    const match = CONFESSION.exec(foldInPlace(line.text));
    if (match !== null) {
      const span = { start: match.index, length: match[0].length };
      const passage = readPassage(lines, at, span, isPlace);
      if (passage?.block.some(isUseful)) {
        const mention = describePassage(passage, heading);
        if (!found.has(mention.fingerprint)) found.set(mention.fingerprint, mention);
      }
      if (passage !== null && passage.title !== '') at += passage.block.length;
    }
    if (line.isHeading) heading = line.text;
  }
  return [...found.values()];
}
