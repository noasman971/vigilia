/**
 * Beaucoup de textes, repliés une fois et gardés le temps d'un écran : chercher un mot n'est plus que lire une longue chaîne, au
 * lieu de replier chaque texte à chaque lettre tapée. Mêmes réponses que `answers` (`word-match.ts`). Pur.
 */
import type { Bible } from '../library/library-types.ts';
import { foldText, listBeginnings } from './word-match.ts';

type Language = Bible['language'];

export type FoldedLines = {
  /** Textes repliés, un par ligne. */
  readonly text: string;
  /** Place de chaque ligne dans `text`. */
  readonly starts: readonly number[];
};

/** @param text Les textes, un par ligne. */
export function foldLines(text: string, language: Language): FoldedLines {
  const folded = foldText(text, language);
  const starts = [0];
  for (let end = folded.indexOf('\n'); end !== -1; end = folded.indexOf('\n', end + 1)) starts.push(end + 1);
  return { text: folded, starts };
}

const ENDS_IN_WORD = /[\p{L}\p{N}]$/u;

/** Vrai si une lettre ou un chiffre touche cette place : un mot n'y commence pas. `text` : replié, donc sans capitales. */
function isInsideWord(text: string, place: number): boolean {
  if (place === 0) return false;
  const before = text.charCodeAt(place - 1);
  if (before < 0x80) return (before >= 0x61 && before <= 0x7a) || (before >= 0x30 && before <= 0x39);
  return ENDS_IN_WORD.test(text.slice(Math.max(0, place - 2), place));
}

/** Lignes où un mot commence ainsi, dans l'ordre. */
function listLinesWith({ text, starts }: FoldedLines, beginning: string): readonly number[] {
  const lines: number[] = [];
  let line = 0;
  let place = text.indexOf(beginning);
  while (place !== -1) {
    while ((starts[line + 1] ?? Infinity) <= place) line += 1;
    const isFound = !isInsideWord(text, place);
    if (isFound) lines.push(line);
    // Une ligne trouvée ne se lit pas deux fois.
    place = text.indexOf(beginning, isFound ? (starts[line + 1] ?? text.length) : place + 1);
  }
  return lines;
}

/** Lignes qui ont un mot commençant par l'un de ces débuts, dans l'ordre, chacune une fois. */
function listLinesWithAny(lines: FoldedLines, beginnings: readonly string[]): readonly number[] {
  const [only, ...others] = beginnings.map((beginning) => listLinesWith(lines, beginning));
  if (only === undefined || others.length === 0) return only ?? [];
  return [...new Set([...only, ...others.flat()])].sort((one, other) => one - other);
}

const readLine = ({ text, starts }: FoldedLines, line: number): FoldedLines => ({
  text: text.slice(starts[line], starts[line + 1]),
  starts: [0],
});

/** Rangs des lignes où chaque mot cherché commence un mot, dans l'ordre ; aucun sans mot. */
export function findLines(
  lines: FoldedLines,
  words: readonly string[],
  language: Language,
): readonly number[] {
  // Le mot le plus long d'abord : sans doute le plus rare.
  const [rarest, ...others] = [...words]
    .sort((one, other) => other.length - one.length)
    .map((word) => listBeginnings(word, language));
  if (rarest === undefined) return [];
  const hasOthers = (line: number) => {
    const own = readLine(lines, line);
    return others.every((beginnings) => listLinesWithAny(own, beginnings).length > 0);
  };
  const found = listLinesWithAny(lines, rarest);
  return others.length === 0 ? found : found.filter(hasOthers);
}
