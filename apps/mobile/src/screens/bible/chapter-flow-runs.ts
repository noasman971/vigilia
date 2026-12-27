/** Chapitre à la suite, comme dans la maquette : des versets sur les mêmes lignes, une lettrine en tête. Pur. */
import type { Bible } from '../../library/library-types.ts';
import { RUN_STYLES, type PrayerRun } from '../../prayer-text/runs.ts';
import type { ReadVerse } from './shelf.ts';
import { raiseDigits } from './raise-digits.ts';
import { showText } from './verse-runs.ts';

/** Morceau d'un verset. `isBubble` : la place de la bulle qui ouvre le commentaire. */
export type FlowRun = PrayerRun & { readonly verse: number; readonly isBubble?: boolean };

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
/** Le calcul des lignes compte la bulle comme des blancs de même largeur, collés au dernier mot. */
const BUBBLE_ROOM = NO_BREAK_SPACE.repeat(5);

/** Bloc le plus court avant de couper à une fin d'alinéa, et le plus long : iOS ne dessine pas un texte sans fin. */
const BLOCK = { shortest: 12, longest: 24 } as const;

/** Blocs de versets d'un chapitre ; un chapitre court n'en a qu'un. */
export function splitFlow(verses: readonly ReadVerse[]): readonly (readonly ReadVerse[])[] {
  const blocks: ReadVerse[][] = [];
  let current: ReadVerse[] = [];
  for (const verse of verses) {
    current.push(verse);
    const isLongEnough = current.length >= BLOCK.shortest && verse.endsParagraph;
    if (!isLongEnough && current.length < BLOCK.longest) continue;
    blocks.push(current);
    current = [];
  }
  return current.length === 0 ? blocks : [...blocks, current];
}

/**
 * Morceaux d'un bloc : numéro, texte, bulle.
 * @param hasCap Vrai : le premier verset s'ouvre par la lettrine, sans son numéro.
 */
export function buildFlowRuns(
  verses: readonly ReadVerse[],
  language: Bible['language'],
  commented: ReadonlySet<number>,
  hasCap: boolean,
): readonly FlowRun[] {
  return verses.flatMap(({ number, text }, index): FlowRun[] => {
    const isLast = index === verses.length - 1;
    const hasBubble = commented.has(number);
    const end = isLast ? '' : ' ';
    return [
      ...(hasCap && index === 0
        ? []
        : [
            {
              ...RUN_STYLES.text,
              tone: 'rubric' as const,
              text: `${raiseDigits(number)}${NO_BREAK_SPACE}`,
              verse: number,
            },
          ]),
      { ...RUN_STYLES.text, text: `${showText(text, language)}${hasBubble ? '' : end}`, verse: number },
      ...(hasBubble
        ? [
            { ...RUN_STYLES.text, text: BUBBLE_ROOM, verse: number, isBubble: true },
            ...(end === '' ? [] : [{ ...RUN_STYLES.text, text: end, verse: number }]),
          ]
        : []),
    ];
  });
}

/** Suite d'un texte à lettrine : la première lettre s'en va, le reste du mot garde sa forme. */
export function dropFirstLetter(runs: readonly PrayerRun[]): readonly PrayerRun[] {
  const [first, ...others] = runs;
  return first === undefined ? [] : [{ ...first, text: first.text.slice(1).replace(/^ /, '') }, ...others];
}

/** Versets et ligne où chacun commence, d'après le nombre de caractères de chaque ligne. */
export function listLineStarts(
  runs: readonly FlowRun[],
  lineLengths: readonly number[],
): readonly (readonly [verse: number, line: number])[] {
  const starts = new Map<number, number>();
  let position = 0;
  let line = 0;
  let lineEnd = lineLengths[0] ?? 0;
  for (const { verse, text } of runs) {
    while (position >= lineEnd && line < lineLengths.length - 1) {
      line += 1;
      lineEnd += lineLengths[line] ?? 0;
    }
    if (!starts.has(verse)) starts.set(verse, line);
    position += text.length;
  }
  return [...starts];
}
