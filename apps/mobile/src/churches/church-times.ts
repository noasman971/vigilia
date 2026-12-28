/** Heures de confession d'une église : celles qui viennent, et comment les dire. Pur, l'heure en argument. */
import { capitalize } from '../ui/liturgical-words.ts';
import type { Church, HourRule, Slot } from './church-types.ts';

const DAY = 86_400_000;
const DAY_NAMES = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'] as const;
const MONTH_NAMES = [
  ...['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet'],
  ...['août', 'septembre', 'octobre', 'novembre', 'décembre'],
] as const;
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
/** Jours cherchés dans un annuaire ; pour un relevé à la main, deux semaines. */
const HORIZON = { rules: 35, week: 14 } as const;
/** Une confession avant 5 h est sans doute une erreur de l'annuaire. */
export const EARLIEST = 300;
/** Au-delà de deux ans, un horaire a pu changer. */
const OLD_DAYS = 730;

/** Jour et minute, à l'heure de l'église. */
export type LocalTime = { readonly date: string; readonly minute: number };

const toTime = (date: string): number => Date.parse(`${date}T00:00Z`);
export const addDays = (date: string, days: number): string =>
  new Date(toTime(date) + days * DAY).toISOString().slice(0, 10);
export const countDays = (from: string, to: string): number => Math.round((toTime(to) - toTime(from)) / DAY);
export const readWeekday = (date: string): number => new Date(toTime(date)).getUTCDay();

const clocks = new Map<string, Intl.DateTimeFormat>();

/** L'heure qui compte est celle de l'église, pas celle du téléphone. */
export function readLocalTime(timeZone: string, now: Date): LocalTime {
  let clock = clocks.get(timeZone);
  if (clock === undefined) {
    const digits = { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' };
    clock = new Intl.DateTimeFormat('en-CA', { ...(digits as object), timeZone, hourCycle: 'h23' });
    clocks.set(timeZone, clock);
  }
  const parts = new Map(clock.formatToParts(now).map(({ type, value }) => [type, value]));
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.get(type) ?? '';
  return {
    date: `${read('year')}-${read('month')}-${read('day')}`,
    minute: (Number(read('hour')) % 24) * 60 + Number(read('minute')),
  };
}

/** Vrai si une règle vaut ce jour-là. */
export function isRuleOn(rule: HourRule, date: string): boolean {
  const [days, , , rank, months, , from, until, only, absences] = rule;
  if (only) return only === date;
  const week = Math.ceil(Number(date.slice(8)) / 7);
  const isLast = addDays(date, 7).slice(5, 7) !== date.slice(5, 7);
  return (
    ((days >> readWeekday(date)) & 1) === 1 &&
    (!rank || (rank === -1 ? isLast : rank === week)) &&
    (!months || ((months >> Number(date.slice(5, 7))) & 1) === 1) &&
    (!from || date >= from) &&
    (!until || date <= until) &&
    absences?.some(([first, last]) => date >= first && date <= last) !== true
  );
}

function listSlots(church: Church, today: string, releaseDate: string): Slot[] {
  const { week, rules, dates = [] } = church;
  if (week !== undefined) {
    return Array.from({ length: HORIZON.week }, (_, day) => day).flatMap((day) =>
      (week[(readWeekday(today) + day) % 7] ?? []).map(([start, end]): Slot => [
        day,
        Math.round(start * 60),
        Math.round(end * 60),
      ]),
    );
  }
  if (rules !== undefined) {
    return Array.from({ length: HORIZON.rules }, (_, day) => day)
      .flatMap((day) => {
        const date = addDays(today, day);
        return rules
          .filter((rule) => isRuleOn(rule, date))
          .map(([, start, end, , , note]): Slot => [day, start, end || 0, note]);
      })
      .sort((one, other) => one[0] - other[0] || one[1] - other[1]);
  }
  const elapsed = countDays(releaseDate, today);
  return Array.from({ length: Math.floor(dates.length / 3) }, (_, index): Slot => {
    const [day = 0, start = 0, end = 0] = dates.slice(3 * index, 3 * index + 3);
    return [day - elapsed, start, end];
  });
}

/** Confessions qui restent à venir. */
export function listComingSlots(church: Church, now: LocalTime, releaseDate: string): readonly Slot[] {
  return listSlots(church, now.date, releaseDate).filter(
    ([day, start, end]) => day > 0 || (day === 0 && (end || start) > now.minute),
  );
}

export function writeMinute(minute: number): string {
  const rest = minute % 60;
  const hour = `${Math.floor(minute / 60)}${NO_BREAK_SPACE}h`;
  return rest === 0 ? hour : `${hour}${NO_BREAK_SPACE}${String(rest).padStart(2, '0')}`;
}

/** « 27 décembre », ou « 27 décembre 2026 ». */
export function writeDate(date: string, hasYear = true): string {
  const day = Number(date.slice(8));
  const words = `${day === 1 ? '1er' : day} ${MONTH_NAMES[Number(date.slice(5, 7)) - 1]}`;
  return hasYear ? `${words} ${date.slice(0, 4)}` : words;
}

/** « Aujourd'hui », « Demain », « Samedi », ou « Samedi 9 janvier ». */
export function nameSlotDay(today: string, day: number): string {
  if (day === 0) return 'Aujourd’hui';
  if (day === 1) return 'Demain';
  const date = addDays(today, day);
  const name = DAY_NAMES[readWeekday(date)] ?? '';
  return day < 7 ? name : `${name} ${writeDate(date, false)}`;
}

/** « de 12 h 45 à 13 h 30 ». */
export function writeRange(start: number, end: number): string {
  const range = end
    ? `de ${writeMinute(start)} à ${end === 1440 ? 'minuit' : writeMinute(end)}`
    : `à partir de ${writeMinute(start)}`;
  return start < EARLIEST ? `${range} (heure inhabituelle, à vérifier)` : range;
}

/** « Aujourd'hui de 12 h 45 à 13 h 30 », ou « Maintenant, jusqu'à 13 h 30 ». */
export const writeSlot = ([day, start, end]: Slot, now: LocalTime): string =>
  day === 0 && end !== 0 && start <= now.minute
    ? `Maintenant, jusqu’à ${writeMinute(end)}`
    : `${nameSlotDay(now.date, day)} ${writeRange(start, end)}`;

const joinWords = (words: readonly string[]): string =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} et ${words.at(-1)}`;

const RANKS: Readonly<Record<string, string>> = {
  1: 'premier',
  2: 'deuxième',
  3: 'troisième',
  4: 'quatrième',
  5: 'cinquième',
  '-1': 'dernier',
};
/** Masques : samedi et dimanche ; dimanche. */
const WEEKEND = 65;
const SUNDAY = 1;

function writeRuleDays([days, , , rank, , , , , only]: HourRule): string {
  if (only) return `le ${(DAY_NAMES[readWeekday(only)] ?? '').toLowerCase()} ${writeDate(only, false)}`;
  const names = [1, 2, 3, 4, 5, 6, 0]
    .filter((day) => (days >> day) & 1)
    .map((day) => (DAY_NAMES[day] ?? '').toLowerCase());
  const rankName = RANKS[rank ?? 0];
  if (rankName !== undefined) return `le ${rankName} ${joinWords(names)} du mois`;
  if (names.length === 7) return 'tous les jours';
  if (names.length === 5 && !(days & WEEKEND)) return 'du lundi au vendredi';
  if (names.length === 6 && !(days & SUNDAY)) return 'du lundi au samedi';
  return `${names.length > 1 ? 'les' : 'le'} ${joinWords(names)}`;
}

function writeRuleMonths(months = 0): string {
  const shown = MONTH_NAMES.map((_name, index) => index).filter((index) => (months >> (index + 1)) & 1);
  const first = shown[0];
  const last = shown.at(-1);
  if (first === undefined || last === undefined) return '';
  const name = (index: number) => MONTH_NAMES[index] ?? '';
  if (shown.length > 2 && last - first === shown.length - 1)
    return `, ${/^[ao]/.test(name(first)) ? 'd’' : 'de '}${name(first)} à ${name(last)}`;
  return `, en ${joinWords(shown.map(name))}`;
}

/** Règle d'un annuaire en une phrase : « Le samedi de 16 h à 17 h ». */
export function writeRule(rule: HourRule): string {
  const [, start, end, , months, , from, until] = rule;
  const since = from ? `, dès le ${writeDate(from, false)}` : '';
  const limit = until ? `, jusqu’au ${writeDate(until, false)}` : '';
  return capitalize(
    `${writeRuleDays(rule)} ${writeRange(start, end)}${writeRuleMonths(months)}${since}${limit}`,
  );
}

/** « 10:30 » de la phrase d'une paroisse : « 10 h 30 ». */
export const writeSentence = (sentence: string): string =>
  sentence
    .replace(/\b(\d\d):(\d\d)\b/gu, (_, hour: string, minute: string) =>
      writeMinute(Number(hour) * 60 + Number(minute)),
    )
    .replace(/\.$/u, '');

/** Vrai si l'annuaire n'a pas vérifié cet horaire depuis longtemps. */
export const isOld = ({ rules, verified }: Church, today: string): boolean =>
  rules !== undefined && (!verified || countDays(verified, today) > OLD_DAYS);

export const writeVerified = ({ verified }: Church): string =>
  verified ? writeDate(verified) : 'date inconnue';

/** Jours où un horaire ordinaire ne vaut plus guère. */
export const isFeastDay = (date: string): boolean => /-(12-2[45]|12-31|01-01|01-06)$/.test(date);
