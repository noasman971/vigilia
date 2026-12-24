/** Jours du calendrier : calculés par tranches, un mois à la fois, et rangés en lignes pour la liste. Pur. */
import type { CalendarData } from '@vigilia/content-schema';
import { computeRange } from '../../liturgy/compute-range.ts';
import { describeDay, type DayView } from '../../liturgy/day-view.ts';
import type { AppEngine } from '../../liturgy/engine.ts';
import { listMonthDates, readMonthOf } from './calendar-months.ts';

/** Un jour du calendrier ; `view` vaut `null` si le moteur n'a pas pu le calculer, et l'écran le dit. */
export type CalendarDay = { readonly date: string; readonly view: DayView | null };

export type CalendarMonth = { readonly month: string; readonly days: readonly CalendarDay[] };

/** Une ligne de la liste : le titre d'un mois, ou un jour. */
export type UpcomingRow =
  | { readonly kind: 'month'; readonly key: string; readonly month: string }
  | { readonly kind: 'day'; readonly key: string; readonly day: CalendarDay };

type DayEngine = Pick<AppEngine, 'day' | 'plan'>;

/** Décrit un jour. Un jour en échec n'emporte pas les autres. */
export function describeCalendarDay(engine: DayEngine, data: CalendarData, date: string): CalendarDay {
  try {
    return { date, view: describeDay(engine, data, date) };
  } catch (error) {
    // Sans la date : le journal du téléphone n'a pas à dire quel jour on prie.
    console.warn('Jour non calculé.', error);
    return { date, view: null };
  }
}

/**
 * Calcule les jours d'un mois sans bloquer l'écran.
 * @returns `null` si l'arrêt a été demandé.
 */
export async function loadCalendarMonth(
  engine: DayEngine,
  data: CalendarData,
  month: string,
  signal: { readonly aborted: boolean },
): Promise<CalendarMonth | null> {
  const days: CalendarDay[] = [];
  const onDay = (date: string) => void days.push(describeCalendarDay(engine, data, date));
  const isComplete = await computeRange(listMonthDates(month), { signal, onDay });
  // L'arrêt peut venir après le dernier jour, avant cette ligne.
  return isComplete && !signal.aborted ? { month, days } : null;
}

/** Lignes de la liste : chaque mois, son titre puis ses jours. Le premier titre paraît avant ses jours. */
export function listUpcomingRows(start: string, months: readonly CalendarMonth[]): readonly UpcomingRow[] {
  const shown = months.length === 0 ? [{ month: start, days: [] }] : months;
  return shown.flatMap(({ month, days }): readonly UpcomingRow[] => [
    { kind: 'month', key: month, month },
    ...days.map((day) => ({ kind: 'day', key: day.date, day }) as const),
  ]);
}

/** Mois d'une ligne de la liste. */
export function readRowMonth(row: UpcomingRow): string {
  return row.kind === 'month' ? row.month : readMonthOf(row.day.date);
}

/** Jours à montrer sous aujourd'hui pour remplir l'écran le plus haut. */
const DAYS_BELOW_TODAY = 12;

/**
 * Mois à calculer avant de montrer la liste. À la fin d'un mois, le suivant aussi : sans lui, aujourd'hui ne
 * pourrait pas monter à sa place.
 */
export function countFirstMonths(today: string): number {
  const remaining = listMonthDates(readMonthOf(today)).length - Number(today.slice(8));
  return remaining < DAYS_BELOW_TODAY ? 2 : 1;
}
