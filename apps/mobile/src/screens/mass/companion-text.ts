/** Textes français qui accompagnent la messe, en morceaux à dessiner. Leurs marques : `<i>`, `<sup>`, `{rouge}` et ✠. Pur. */
import { sliceRuns } from '../../prayer-text/line-breaker.ts';
import { RUN_STYLES, type PrayerRun, type RunStyle } from '../../prayer-text/runs.ts';
import { normalize } from './companion-keys.ts';

const CROSS: RunStyle = { face: 'signs', tone: 'rubric', sizeRatio: 0.84 };
/** Appel d'une note, ou « 1ʳᵉ » : plus petit, sans changer l'interligne. */
const SUPERSCRIPT_RATIO = 0.7;
const MARKS = /(<i>.*?<\/i>|<sup>.*?<\/sup>|\{[^}]*\}|✠)/su;

function styleMark(piece: string, base: RunStyle): PrayerRun[] {
  if (piece === '✠') return [{ ...CROSS, text: piece }];
  if (piece.startsWith('{')) return [{ ...base, tone: 'rubric', text: piece.slice(1, -1) }];
  if (piece.startsWith('<i>')) {
    const face = base.face === 'italic' ? 'regular' : 'italic';
    return splitMarks(piece.slice(3, -4), { ...base, face });
  }
  if (piece.startsWith('<sup>'))
    return [{ ...base, sizeRatio: (base.sizeRatio ?? 1) * SUPERSCRIPT_RATIO, text: piece.slice(5, -6) }];
  return [{ ...base, text: piece }];
}

const splitMarks = (text: string, base: RunStyle): PrayerRun[] =>
  text
    .split(MARKS)
    .filter((piece) => piece !== '')
    .flatMap((piece) => styleMark(piece, base));

/** Un texte français ; `base` : son style hors des marques. */
export const readFrenchRuns = (text: string, base: RunStyle = RUN_STYLES.text): PrayerRun[] =>
  splitMarks(text, base);

/** Le même, sans ses marques : pour le lecteur d'écran. */
export const readFrenchWords = (text: string): string => text.replace(/<[^>]+>|[{}]/gu, '');

/** Rang du premier caractère après un nombre de lettres, comptées comme `normalize` les compte. */
function findCut(text: string, letters: number): number {
  let count = 0;
  let index = 0;
  for (const character of text) {
    if (count >= letters && /\p{L}/u.test(character)) return index;
    count += normalize(character).length;
    index += character.length;
  }
  return text.length;
}

/** Coupe un bloc latin là où son français, ou un geste, se glisse. Les lettres d'une rubrique ne comptent pas. */
export function cutRuns(runs: readonly PrayerRun[], sizes: readonly number[]): (readonly PrayerRun[])[] {
  const said = runs.map(({ text, tone }) => (tone === 'rubric' ? ' '.repeat(text.length) : text)).join('');
  const pieces: (readonly PrayerRun[])[] = [];
  let start = 0;
  sizes.forEach((size, rank) => {
    const end = rank === sizes.length - 1 ? said.length : start + findCut(said.slice(start), size);
    pieces.push(sliceRuns(runs, start, end));
    start = end;
  });
  return pieces;
}
