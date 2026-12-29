/**
 * Mots français du calendrier : dates, classes, couleurs. Les titres des jours n'y sont pas : ils
 * viennent de la base, en latin.
 */
import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import type { CalendarDay, ClassNumber } from './calendar-day.ts';

/** Un morceau de texte, ou une lettre supérieure (« er » de « 1er »). */
export type TextPart = string | { readonly superscript: string };

export const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'] as const;

const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
] as const;

const COLOR_NAMES: Readonly<Record<LiturgicalColor, string>> = {
  white: 'blanc',
  red: 'rouge',
  green: 'vert',
  violet: 'violet',
  rose: 'rose',
  black: 'noir',
};

/** Mention des jours que touche une question de rubriques ouverte. */
export const OPEN_RUBRICS_LABEL = 'rubriques à confirmer';

/** Première lettre en capitale. */
export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Texte simple, sans lettres supérieures (titres d'onglet, lecteurs d'écran). */
export const toPlainText = (parts: readonly TextPart[]): string =>
  parts.map((part) => (typeof part === 'string' ? part : part.superscript)).join('');

function splitDate(date: string): { year: string; month: string; dayOfMonth: number } {
  const [year = '', month = '', dayOfMonth = ''] = date.split('-');
  return { year, month: MONTHS[Number(month) - 1] ?? '', dayOfMonth: Number(dayOfMonth) };
}

/** Quantième : « 1er », « 2 »… */
export function describeDayOfMonth(date: string): TextPart[] {
  const { dayOfMonth } = splitDate(date);
  return dayOfMonth === 1 ? ['1', { superscript: 'er' }] : [String(dayOfMonth)];
}

/** « 1er janvier ». */
export const describeDayAndMonth = (date: string): TextPart[] => [
  ...describeDayOfMonth(date),
  ` ${splitDate(date).month}`,
];

/** « 1er janvier 2027 ». */
export const describeDate = (date: string): TextPart[] => [
  ...describeDayAndMonth(date),
  ` ${splitDate(date).year}`,
];

/** « vendredi 1er janvier 2027 ». */
export const describeFullDate = (day: CalendarDay): TextPart[] => [
  `${WEEKDAYS[day.weekday]} `,
  ...describeDate(day.date),
];

/** « Janvier 2027 », d'une clé `AAAA-MM`. */
export function describeMonth(monthKey: string): string {
  const { month, year } = splitDate(monthKey);
  return `${capitalize(month)} ${year}`;
}

/** « Vendredi 1er janvier 2027 », pour un titre. */
export const describeFullDateAsTitle = (day: CalendarDay): TextPart[] => [
  `${capitalize(WEEKDAYS[day.weekday])} `,
  ...describeDate(day.date),
];

/** « 1re classe », « 2e classe »… */
export const describeClass = (classNumber: ClassNumber): TextPart[] => [
  String(classNumber),
  { superscript: classNumber === 1 ? 're' : 'e' },
  ' classe',
];

/** « violet », ou « violet ou rose » quand une autre couleur est permise. */
export function describeColor(day: CalendarDay): string {
  const name = COLOR_NAMES[day.color];
  return day.permittedColor === null ? name : `${name} ou ${COLOR_NAMES[day.permittedColor]}`;
}

/** Message d'un jour hors du calendrier : le site doit être reconstruit au moins une fois par an. */
export function describeLimits(days: readonly CalendarDay[]): string {
  const [first, last] = [days.at(0), days.at(-1)];
  if (first === undefined || last === undefined) return 'Ce calendrier est vide. Il doit être mis à jour.';
  const [from, to] = [first, last].map((day) => toPlainText(describeDate(day.date)));
  return `Ce calendrier va du ${from} au ${to}. Il doit être mis à jour pour afficher ce jour.`;
}
