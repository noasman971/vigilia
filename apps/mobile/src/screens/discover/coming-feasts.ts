/** Prochaines grandes fêtes de la page du temps liturgique (`liturgy/great-feasts.ts` dit lesquelles). Pur. */
import { addDays } from '../../liturgy/day-view.ts';
import type { AppEngine } from '../../liturgy/engine.ts';
import { readGreatFeast, type GreatFeast } from '../../liturgy/great-feasts.ts';

/** La fête d'un jour, ou `null` : ce jour n'en est pas une, ou ne se calcule pas. */
export function findGreatFeast(engine: Pick<AppEngine, 'day'>, date: string): GreatFeast | null {
  try {
    return readGreatFeast(engine, date);
  } catch (error) {
    console.warn('Jour non calculé.', error);
    return null;
  }
}

/** Jours où chercher : trois grandes fêtes de suite tiennent toujours dans cinq mois. */
const LOOK_AHEAD = 150;

/** Jours à parcourir, à partir de demain. */
export const listDaysAhead = (today: string): readonly string[] =>
  Array.from({ length: LOOK_AHEAD }, (_, index) => addDays(today, index + 1));
