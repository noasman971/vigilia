/** Prochaines grandes fêtes de la page du temps liturgique (`liturgy/great-feasts.ts` dit lesquelles). Pur. */
import { computeDayOfWeek, parseCivilDate } from '@vigilia/liturgy-engine';
import { addDays } from '../../liturgy/day-view.ts';
import type { AppEngine } from '../../liturgy/engine.ts';
import { readGreatFeast, type GreatFeast } from '../../liturgy/great-feasts.ts';
import { capitalize, formatLongDate, WEEKDAY_NAMES } from '../../ui/liturgical-words.ts';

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

const MILLISECONDS_IN_DAY = 86_400_000;

/** Jours d'une date à une autre, sans fuseau. */
const countDays = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / MILLISECONDS_IN_DAY);

/** « Demain », « Mercredi, dans 4 jours », puis la date au-delà d'une semaine. */
export function describeFeastDelay(date: string, today: string): string {
  const count = countDays(today, date);
  if (count === 1) return 'Demain';
  const isSoon = count < 7;
  const weekday = capitalize(WEEKDAY_NAMES[computeDayOfWeek(parseCivilDate(date))]);
  return `${isSoon ? weekday : formatLongDate(date, false)}, dans ${count} jours`;
}
