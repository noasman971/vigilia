/**
 * Rappel de confession : le rythme choisi, et les jours où il sonne. Pur, le moment présent en argument.
 *
 * Un rappel est à une heure de la montre (ADR 0012, section 6.2). L'app ne confie au téléphone que des rappels datés :
 * elle les refait à chaque ouverture. Discret au départ : rien n'y dit de quoi il s'agit.
 */
import { addDays, readWeekday, writeMinute } from '../churches/church-times.ts';
import { isRecord } from '../preferences/stored-json.ts';
import type { ReminderSettings, WallTime } from '../reminders/reminders.ts';
import { compareWallMoments, parseWallTime, type WallMoment } from '../reminders/wall-time.ts';
import { formatLongDate } from '../ui/liturgical-words.ts';

export const RHYTHMS = [
  { value: 'week', label: 'Chaque semaine' },
  { value: 'two-weeks', label: 'Toutes les deux semaines' },
  { value: 'month', label: 'Chaque mois' },
  { value: 'first-friday', label: 'Premier vendredi' },
  { value: 'first-saturday', label: 'Premier samedi' },
] as const;
export type Rhythm = (typeof RHYTHMS)[number]['value'];

/** Jours entre deux rappels. « Chaque mois » : toutes les quatre semaines, pour garder le jour choisi. */
const STEPS: Readonly<Partial<Record<Rhythm, number>>> = { week: 7, 'two-weeks': 14, month: 28 };
/** Jour imposé par le rythme ; 0 : dimanche. */
const OWN_WEEKDAYS: Readonly<Partial<Record<Rhythm, number>>> = { 'first-friday': 5, 'first-saturday': 6 };

export type ConfessionReminder = {
  readonly isOn: boolean;
  readonly rhythm: Rhythm;
  /** De 0, dimanche, à 6. Sans effet pour un premier vendredi ou un premier samedi. */
  readonly weekday: number;
  readonly time: WallTime;
  /** Premier jour où il peut sonner ; vide : jamais allumé. Le compte des semaines part de là. */
  readonly since: string;
  /** « named » : il parle de la confession, et nomme l'église la plus proche. Choisi par la personne, jamais au départ. */
  readonly wording: ReminderSettings['wording'];
};

export const NO_REMINDER: ConfessionReminder = {
  isOn: false,
  rhythm: 'month',
  weekday: 6,
  time: { hour: 10, minute: 0 },
  since: '',
  wording: 'discreet',
};

const isDate = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/** Lit un enregistrement de forme inconnue : ce qui est abîmé reprend sa valeur de départ. */
export function parseConfessionReminder(stored: unknown): ConfessionReminder {
  if (!isRecord(stored)) return NO_REMINDER;
  const { weekday, since } = stored;
  const isWeekday = Number.isInteger(weekday) && Number(weekday) >= 0 && Number(weekday) <= 6;
  return {
    isOn: stored.isOn === true && isDate(since),
    rhythm: RHYTHMS.find(({ value }) => value === stored.rhythm)?.value ?? NO_REMINDER.rhythm,
    weekday: isWeekday ? Number(weekday) : NO_REMINDER.weekday,
    time: parseWallTime(stored.time) ?? NO_REMINDER.time,
    since: isDate(since) ? since : '',
    wording: stored.wording === 'named' ? 'named' : 'discreet',
  };
}

/** Vrai si le jour de la semaine se choisit. */
export const hasOwnWeekday = ({ rhythm }: ConfessionReminder): boolean => rhythm in OWN_WEEKDAYS;

/** Allume le rappel, ou change son rythme ou son jour : le compte repart de demain. */
export const restartReminder = (
  reminder: ConfessionReminder,
  change: Partial<Pick<ConfessionReminder, 'isOn' | 'rhythm' | 'weekday'>>,
  today: string,
): ConfessionReminder => ({ ...reminder, ...change, since: addDays(today, 1) });

/** Jours du rythme, à partir du premier, sans fin. */
function* walkDays({ rhythm, weekday, since }: ConfessionReminder): Generator<string> {
  const wanted = OWN_WEEKDAYS[rhythm] ?? weekday;
  let day = addDays(since, (wanted - readWeekday(since) + 7) % 7);
  const step = STEPS[rhythm];
  for (; ; day = addDays(day, step ?? 7)) if (step !== undefined || Number(day.slice(8)) <= 7) yield day;
}

/** Prochains jours où le rappel sonne. Vide s'il est éteint. */
export function listReminderDays(
  reminder: ConfessionReminder,
  now: WallMoment,
  count: number,
): readonly string[] {
  if (!reminder.isOn) return [];
  const days: string[] = [];
  for (const date of walkDays(reminder)) {
    if (days.length >= count) break;
    if (compareWallMoments({ date, time: reminder.time }, now) > 0) days.push(date);
  }
  return days;
}

/** « 10 h 30 ». */
export const writeWallTime = ({ hour, minute }: WallTime): string => writeMinute(hour * 60 + minute);

/** « samedi 2 janvier ». */
export const writeReminderDay = (date: string): string => formatLongDate(date, false).toLowerCase();

/** « Chaque mois. Prochain : samedi 2 janvier » ; éteint, les mots de l'appelant. */
export function describeReminder(reminder: ConfessionReminder, now: WallMoment, whenOff: string): string {
  const [next] = listReminderDays(reminder, now, 1);
  if (next === undefined) return whenOff;
  const rhythm = RHYTHMS.find(({ value }) => value === reminder.rhythm)?.label ?? '';
  return `${rhythm}. Prochain : ${writeReminderDay(next)}`;
}
