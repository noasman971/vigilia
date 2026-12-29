/** Cases du choix d'un jour, par ligne. Pur. */
import { SPACE, TARGET } from '../../theme/tokens.ts';

/** « Tous » au corps normal, avec un peu d'air, en dp. */
const WIDEST_WORD = 36;

/** Huit, quatre ou deux, selon ce qui laisse 44 points à chacune, et la place de ses mots. */
export function countDayColumns(width: number, fontScale: number): number {
  const least = Math.max(TARGET.minimum, WIDEST_WORD * fontScale);
  const fits = (columns: number) => (width - (columns - 1) * SPACE[1]) / columns >= least;
  return [8, 4].find(fits) ?? 2;
}
