/**
 * Jours du calendrier, tels que les pages les montrent. Fonctions pures, sans Node ni DOM : la
 * construction et le navigateur s'en servent.
 */
import type { DayOfWeek, LiturgicalClass, LiturgicalColor } from '@vigilia/liturgy-engine';

/** Numéro de classe affiché (I à IV). */
export type ClassNumber = NonNullable<LiturgicalClass['classNumber']>;

/** Un jour affiché : valeurs du moteur, sans aucun texte ajouté. */
export type CalendarDay = {
  /** `AAAA-MM-JJ`. */
  readonly date: string;
  readonly weekday: DayOfWeek;
  /** Titre latin, tel que la base le donne. */
  readonly title: string;
  readonly classNumber: ClassNumber;
  /** Couleur de l'office. */
  readonly color: LiturgicalColor;
  /** Couleur permise à sa place (rose), ou `null`. */
  readonly permittedColor: LiturgicalColor | null;
  /** Vrai si une question de rubriques encore ouverte change le résultat de ce jour. */
  readonly hasOpenRubrics: boolean;
};

/** Un mois : clé `AAAA-MM` et ses jours. */
export type CalendarMonth = { readonly key: string; readonly days: readonly CalendarDay[] };

/** Clé du mois (`AAAA-MM`) d'une date `AAAA-MM-JJ`. */
export const getMonthKey = (date: string): string => date.slice(0, 7);

/** Range les jours par mois, dans leur ordre. */
export function groupByMonth(days: readonly CalendarDay[]): CalendarMonth[] {
  const months = new Map<string, CalendarDay[]>();
  for (const day of days) {
    const key = getMonthKey(day.date);
    months.set(key, [...(months.get(key) ?? []), day]);
  }
  return [...months].map(([key, monthDays]) => ({ key, days: monthDays }));
}

/**
 * Prochains jours de première classe, sans celui d'aujourd'hui.
 * @param days Jours du calendrier, dans l'ordre.
 * @param today Date du jour, `AAAA-MM-JJ`.
 * @param count Nombre de jours au plus.
 */
export function selectUpcomingFirstClass(
  days: readonly CalendarDay[],
  today: string,
  count: number,
): CalendarDay[] {
  return days.filter((day) => day.date > today && day.classNumber === 1).slice(0, count);
}

/** Date `AAAA-MM-JJ` d'une horloge, dans le fuseau de l'appareil. */
export function formatLocalDate(clock: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${clock.getFullYear()}-${pad(clock.getMonth() + 1)}-${pad(clock.getDate())}`;
}
