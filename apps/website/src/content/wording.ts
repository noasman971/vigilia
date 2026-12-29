/** Mots français du calendrier : dates, classes, couleurs. Les titres des jours viennent des données. */
import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { getWeekday, type CalendarDay, type ClassNumber } from './calendar-day.ts';

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'] as const;
const MONTHS = 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre'.split(
  ' ',
);
const CLASSES: Readonly<Record<ClassNumber, string>> = {
  1: 'première',
  2: 'deuxième',
  3: 'troisième',
  4: 'quatrième',
};
const COLORS: Readonly<Record<LiturgicalColor, string>> = {
  violet: 'violet',
  white: 'blanc',
  red: 'rouge',
  green: 'vert',
  rose: 'rose',
  black: 'noir',
};

/** Première lettre en capitale. */
export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** « jeudi ». */
export const describeWeekday = (date: string): string => WEEKDAYS[getWeekday(date)] ?? '';

/** « Janvier 2027 », d'une clé `AAAA-MM`. */
export const describeMonth = (monthKey: string): string =>
  `${capitalize(MONTHS[Number(monthKey.slice(5)) - 1] ?? '')} ${monthKey.slice(0, 4)}`;

/** « vendredi 1ᵉʳ janvier ». */
export function describeDate(date: string): string {
  const [, month, day] = date.split('-').map(Number);
  return `${describeWeekday(date)} ${day === 1 ? '1ᵉʳ' : day} ${MONTHS[(month ?? 1) - 1]}`;
}

/** « vendredi 1ᵉʳ janvier 2027 ». */
export const describeFullDate = (date: string): string => `${describeDate(date)} ${date.slice(0, 4)}`;

/** « première classe ». */
export const describeClass = (classNumber: ClassNumber): string => `${CLASSES[classNumber]} classe`;

/** « blanc ». */
export const describeColor = (color: LiturgicalColor): string => COLORS[color];

/** Message d'un jour hors du calendrier : le site doit être reconstruit au moins une fois par an. */
export function describeLimits(days: readonly CalendarDay[]): string {
  const [first, last] = [days.at(0), days.at(-1)];
  if (first === undefined || last === undefined) return 'Ce calendrier est vide. Il doit être mis à jour.';
  return `Ce calendrier va du ${describeFullDate(first.date)} au ${describeFullDate(last.date)}. Il doit être mis à jour pour afficher ce jour.`;
}
