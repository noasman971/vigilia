/** Chapitre à la suite, comme dans la maquette : des versets sur les mêmes lignes, une lettrine en tête. Pur. */
import type { Bible } from '../../library/library-types.ts';
import { RUN_STYLES, type PrayerRun } from '../../prayer-text/runs.ts';
import type { CommentMark } from './comment-marks.ts';
import type { ReadVerse } from './shelf.ts';
import { raiseDigits } from './raise-digits.ts';
import { showText } from './verse-runs.ts';

/** Morceau d'un verset. `isBubble` : la place de la bulle qui ouvre le commentaire. */
export type FlowRun = PrayerRun & { readonly verse: number; readonly isBubble?: boolean };

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
/** Chasse de ce blanc dans EB Garamond, en part du corps. */
const SPACE_ADVANCE = 0.2;

/**
 * Bulle de commentaire, en part du corps du texte : l'icône, puis le nombre de citations s'il y en a un. Plus basse que
 * l'interligne : elle n'écarte pas les lignes.
 */
export const BUBBLE = { icon: 0.85, gap: 0.08, digits: 0.62, side: 0.2 } as const;
/** Chasse d'un chiffre de Noto Sans, en part de son corps. */
const DIGIT_ADVANCE = 0.58;

/** Largeur d'une bulle, en part du corps du texte. */
export function measureBubble(count: number): number {
  const digits = count === 0 ? 0 : BUBBLE.gap + String(count).length * DIGIT_ADVANCE * BUBBLE.digits;
  return BUBBLE.icon + digits + 2 * BUBBLE.side;
}

/**
 * Place d'une bulle dans le calcul des lignes : un seul caractère, comme dans le texte du téléphone, insécable, et de la
 * largeur du dessin.
 */
const describeBubble = (verse: number, count: number): FlowRun => ({
  ...RUN_STYLES.text,
  text: NO_BREAK_SPACE,
  letterSpacingEm: measureBubble(count) - SPACE_ADVANCE,
  verse,
  isBubble: true,
});

const NO_MARKS: ReadonlyMap<number, CommentMark> = new Map();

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
 * @param marks Nombre de citations de chaque bulle ; sans elles, des bulles sans nombre.
 */
export function buildFlowRuns(
  verses: readonly ReadVerse[],
  language: Bible['language'],
  commented: ReadonlySet<number>,
  hasCap: boolean,
  marks: ReadonlyMap<number, CommentMark> = NO_MARKS,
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
            describeBubble(number, marks.get(number)?.count ?? 0),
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
