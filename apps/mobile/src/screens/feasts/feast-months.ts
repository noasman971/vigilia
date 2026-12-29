/** Grandes fêtes des douze prochains mois, rangées par mois. Pur. */
import { computeDayOfWeek, parseCivilDate } from '@vigilia/liturgy-engine';
import { computeInSlices, type SliceSignal } from '../../liturgy/compute-range.ts';
import { addDays } from '../../liturgy/day-view.ts';
import type { AppEngine } from '../../liturgy/engine.ts';
import { readGreatFeast, type GreatFeast } from '../../liturgy/great-feasts.ts';
import { capitalize, WEEKDAY_NAMES } from '../../ui/liturgical-words.ts';
import { readMonthOf } from '../calendar/calendar-months.ts';

/** Une fête, et le nombre de jours d'ici là. */
export type ComingFeast = GreatFeast & { readonly daysAhead: number };

/** Un mois et ses fêtes ; un mois sans fête n'y est pas. */
export type FeastMonth = { readonly month: string; readonly feasts: readonly ComingFeast[] };

const DAYS_AHEAD = 366;

/** Range des fêtes déjà dans l'ordre du calendrier. */
export function groupByMonth(feasts: readonly ComingFeast[]): readonly FeastMonth[] {
  const months = new Map<string, ComingFeast[]>();
  for (const feast of feasts) {
    const month = readMonthOf(feast.date);
    months.set(month, [...(months.get(month) ?? []), feast]);
  }
  return [...months].map(([month, items]) => ({ month, feasts: items }));
}

type LoadOptions = {
  readonly today: string;
  readonly signal: SliceSignal;
  /** Appelé à chaque fête trouvée, avec toutes celles d'avant : la liste paraît sans attendre la fin de l'année. */
  onFound(feasts: readonly ComingFeast[]): void;
};

/** Cherche les fêtes jour par jour, sans bloquer l'écran. Un jour en échec n'emporte pas les autres. */
export async function loadComingFeasts(
  engine: Pick<AppEngine, 'day'>,
  { today, signal, onFound }: LoadOptions,
): Promise<void> {
  let feasts: readonly ComingFeast[] = [];
  const onItem = (daysAhead: number) => {
    try {
      const feast = readGreatFeast(engine, addDays(today, daysAhead));
      if (feast === null) return;
      feasts = [...feasts, { ...feast, daysAhead }];
      onFound(feasts);
    } catch (error) {
      console.warn('Jour non calculé.', error);
    }
  };
  await computeInSlices(
    Array.from({ length: DAYS_AHEAD }, (_, index) => index),
    { signal, onItem },
  );
}

/** « Aujourd'hui », « Demain », « Vendredi, dans 6 jours ». */
export function writeDistance({ date, daysAhead }: Pick<ComingFeast, 'date' | 'daysAhead'>): string {
  if (daysAhead === 0) return 'Aujourd’hui';
  if (daysAhead === 1) return 'Demain';
  const weekday = capitalize(WEEKDAY_NAMES[computeDayOfWeek(parseCivilDate(date))]);
  return `${weekday}, dans ${daysAhead} jours`;
}
