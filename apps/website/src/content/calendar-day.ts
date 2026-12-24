/** Jours du calendrier, tels que les pages les montrent. Fonctions pures, sans Node ni DOM. */
import type { LiturgicalClass, LiturgicalColor } from '@vigilia/liturgy-engine';

/** Numéro de classe (I à IV). */
export type ClassNumber = NonNullable<LiturgicalClass['classNumber']>;

/** Un jour affiché : valeurs du moteur, sans aucun texte ajouté. */
export type CalendarDay = {
  /** `AAAA-MM-JJ`. */
  readonly date: string;
  /** Titre latin, tel que la base le donne. */
  readonly title: string;
  readonly classNumber: ClassNumber;
  /** Couleur de l'office. */
  readonly color: LiturgicalColor;
  /** Nombre de messes du jour (trois à Noël). */
  readonly massCount: number;
};

/** Clé du mois (`AAAA-MM`) d'une date `AAAA-MM-JJ`. */
export const getMonthKey = (date: string): string => date.slice(0, 7);

/** Jour de la semaine d'une date `AAAA-MM-JJ`, de 0 (dimanche) à 6. */
export function getWeekday(date: string): number {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** Mois du calendrier, dans l'ordre. */
export const listMonths = (days: readonly CalendarDay[]): string[] => [
  ...new Set(days.map(({ date }) => getMonthKey(date))),
];

/** Prochains jours de première classe, après `date`. */
export const selectUpcomingFirstClass = (
  days: readonly CalendarDay[],
  date: string,
  count: number,
): CalendarDay[] => days.filter((day) => day.date > date && day.classNumber === 1).slice(0, count);

/** Date `AAAA-MM-JJ` d'une horloge, dans le fuseau de l'appareil. */
export function formatLocalDate(clock: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${clock.getFullYear()}-${pad(clock.getMonth() + 1)}-${pad(clock.getDate())}`;
}
