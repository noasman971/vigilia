/** Heures de confession d'une église : celles qui viennent, et comment les dire. Pur, l'heure en argument. */
import { capitalize } from '../ui/liturgical-words.ts';
import type { Church, HourRule, Slot } from './church-types.ts';
import { readWeeklyRules } from './weekly-sentences.ts';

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

/** Un jour, et ce qu'une règle lui demande. */
type CalendarDay = {
  readonly date: string;
  readonly weekday: number;
  /** Rang de ce jour de la semaine dans le mois. */
  readonly rank: number;
  readonly isLast: boolean;
  readonly month: number;
};

const describeDay = (date: string): CalendarDay => ({
  ...{ date, weekday: readWeekday(date), month: Number(date.slice(5, 7)) },
  rank: Math.ceil(Number(date.slice(8)) / 7),
  isLast: addDays(date, 7).slice(5, 7) !== date.slice(5, 7),
});

function isRuleOnDay(rule: HourRule, day: CalendarDay): boolean {
  const [days, , , rank, months, , from, until, only, absences] = rule;
  if (only) return only === day.date;
  return (
    ((days >> day.weekday) & 1) === 1 &&
    (!rank || (rank === -1 ? day.isLast : rank === day.rank)) &&
    (!months || ((months >> day.month) & 1) === 1) &&
    (!from || day.date >= from) &&
    (!until || day.date <= until) &&
    absences?.some(([first, last]) => day.date >= first && day.date <= last) !== true
  );
}

/** Vrai si une règle vaut ce jour-là. */
export const isRuleOn = (rule: HourRule, date: string): boolean => isRuleOnDay(rule, describeDay(date));

/** Une date par fuseau, au plus : hier, aujourd'hui et demain. */
const KEPT_CALENDARS = 4;
const calendars = new Map<string, readonly CalendarDay[]>();

/** Les jours qui viennent, comptés une fois pour toutes les églises. */
function readCalendar(today: string): readonly CalendarDay[] {
  const known = calendars.get(today);
  if (known !== undefined) return known;
  const days = Array.from({ length: HORIZON.rules }, (_, day) => describeDay(addDays(today, day)));
  if (calendars.size >= KEPT_CALENDARS) calendars.clear();
  calendars.set(today, days);
  return days;
}

function* walkRules(rules: readonly HourRule[], today: string): Generator<Slot> {
  if (rules.length === 0) return;
  for (const [day, own] of readCalendar(today).entries()) {
    const slots = rules
      .filter((rule) => isRuleOnDay(rule, own))
      .map(([, start, end, , , note]): Slot => [day, start, end || 0, note]);
    yield* slots.length > 1 ? slots.sort((one, other) => one[1] - other[1]) : slots;
  }
}

function* walkWeek(week: NonNullable<Church['week']>, today: string): Generator<Slot> {
  const first = readWeekday(today);
  for (let day = 0; day < HORIZON.week; day++) {
    for (const [start, end] of week[(first + day) % 7] ?? [])
      yield [day, Math.round(start * 60), Math.round(end * 60)];
  }
}

function* walkDates(dates: readonly number[], today: string, releaseDate: string): Generator<Slot> {
  if (dates.length === 0) return;
  const elapsed = countDays(releaseDate, today);
  for (let at = 0; at + 2 < dates.length; at += 3)
    yield [(dates[at] ?? 0) - elapsed, dates[at + 1] ?? 0, dates[at + 2] ?? 0];
}

/** Heures d'une église, de la plus proche à la plus lointaine : qui ne veut que la première s'arrête à elle. */
function* walkSlots({ week, rules, dates = [] }: Church, today: string, releaseDate: string) {
  if (week !== undefined) yield* walkWeek(week, today);
  else if (rules !== undefined) yield* walkRules(rules, today);
  else yield* walkDates(dates, today, releaseDate);
}

const usualRules = new WeakMap<readonly string[], readonly HourRule[]>();

/** Horaire habituel que disent les phrases d'une paroisse, lues une fois. */
function readUsualRules(sentences: readonly string[] = []): readonly HourRule[] {
  const known = usualRules.get(sentences) ?? readWeeklyRules(sentences);
  usualRules.set(sentences, known);
  return known;
}

/** Confessions qui restent à venir : les dates annoncées ; une fois passées, l'horaire habituel de la paroisse. */
function* walkComing(church: Church, now: LocalTime, releaseDate: string): Generator<Slot> {
  const isComing = ([day, start, end]: Slot) => day > 0 || (day === 0 && (end || start) > now.minute);
  let hasSlot = false;
  for (const slot of walkSlots(church, now.date, releaseDate)) {
    if (!isComing(slot)) continue;
    hasSlot = true;
    yield slot;
  }
  if (hasSlot || church.dates === undefined) return;
  for (const slot of walkRules(readUsualRules(church.sentences), now.date)) if (isComing(slot)) yield slot;
}

export const listComingSlots = (church: Church, now: LocalTime, releaseDate: string): readonly Slot[] => [
  ...walkComing(church, now, releaseDate),
];

/** La première qui convient, sans calculer les suivantes. */
export function findComingSlot(
  church: Church,
  now: LocalTime,
  releaseDate: string,
  accepts: (slot: Slot) => boolean,
): Slot | undefined {
  for (const slot of walkComing(church, now, releaseDate)) if (accepts(slot)) return slot;
  return undefined;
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

/** « Confession : aujourd'hui de 12 h 45 à 13 h 30 ». Seule sous le nom d'une église, une heure passerait pour une messe. */
export function writeConfession(slot: Slot, now: LocalTime): string {
  const words = writeSlot(slot, now);
  return `Confession : ${words.charAt(0).toLowerCase()}${words.slice(1)}`;
}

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

/** Vrai si l'annuaire n'a pas vérifié cet horaire depuis longtemps, ou ne dit pas quand. */
export const isOld = ({ rules, verified }: Church, today: string): boolean =>
  rules !== undefined && (!verified || countDays(verified, today) > OLD_DAYS);

/** « Horaire vérifié le 3 mars 2026 », ou « Date de vérification inconnue ». */
export const writeVerified = ({ verified }: Church): string =>
  verified ? `Horaire vérifié le ${writeDate(verified)}` : 'Date de vérification inconnue';

/** « Horaire lu sur le site de la paroisse le 3 janvier 2027 ». */
const writeRead = ({ source, isCorrected, verified = '' }: Church): string | null => {
  if (isCorrected) return `Horaire corrigé le ${writeDate(verified)}, après un signalement`;
  return source === 'p' ? `Horaire lu sur le site de la paroisse le ${writeDate(verified)}` : null;
};

/** Jour du relevé de Montréal, fait à la main. */
const HAND_DATE = '2026-12-23';

/**
 * D'où vient une heure et de quand elle est : « Horaire de Confessio au 28 décembre 2026 » ; vide pour un relevé qui n'en a pas.
 * @param timesDate Jour des horaires de Confessio.
 */
export function writeSurveyDate(church: Church, timesDate: string): string {
  if (church.source === 'c') return timesDate === '' ? '' : `Horaire de Confessio au ${writeDate(timesDate)}`;
  if (church.source === 'm') return `Horaire relevé à la main le ${writeDate(HAND_DATE)}`;
  return church.rules === undefined ? '' : (writeRead(church) ?? writeVerified(church));
}

/** Jours où un horaire ordinaire ne vaut plus guère. */
export const isFeastDay = (date: string): boolean => /-(12-2[45]|12-31|01-01|01-06)$/.test(date);
