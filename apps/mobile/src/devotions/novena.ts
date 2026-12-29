/**
 * Neuvaine : neuf jours de suite, et les prières choisies par la personne (ADR 0012, section 4.4). Pur.
 *
 * Le jour se déduit de la date. L'app ne garde ni les jours priés, ni les jours manqués, et ne les demande pas.
 */
import type { FileId } from '@vigilia/content-schema';
import { addDays } from '../liturgy/day-view.ts';
import type { DatedReminder, WallTime } from '../reminders/reminders.ts';
import type { PrayerId } from './prayer-catalogue.ts';

export const NOVENA_LENGTH = 9;
/** Neuvaines gardées à la fois : leurs rappels doivent tenir avec ceux de chaque jour (ADR 0012, section 4.5). */
export const MAX_NOVENAS = 3;

/** Dernier jour : la veille de la fête, ou la fête elle-même. */
export type NovenaEnd = 'eve' | 'feast';
/** La veille, en attendant la réponse du propriétaire (ADR 0012, point 8). Le premier jour se change à la main. */
export const NOVENA_END: NovenaEnd = 'eve';

/** Fête, et son jour cette année-là, transfert compris. */
export type NovenaFeast = { readonly file: FileId; readonly date: string };

export type Novena = {
  readonly id: string;
  /** `null` : neuvaine sans fête. */
  readonly feast: NovenaFeast | null;
  /** « 2026-11-29 ». */
  readonly firstDay: string;
  /** Prières de chaque jour, dans l'ordre où elles ont été choisies. Vide : la personne prie avec son livre. */
  readonly prayers: readonly PrayerId[];
  /**
   * Heure du rappel de chaque jour, ou `null`. Aucun écran ne la règle encore : rien ne sonnerait (ADR 0012, lot D9).
   * Une sauvegarde peut en porter une.
   */
  readonly reminder: WallTime | null;
};

/** Où en est une neuvaine un jour donné. */
export type NovenaProgress =
  | { readonly kind: 'notBegun' }
  | { readonly kind: 'day'; /** De 1 à 9. */ readonly day: number }
  | { readonly kind: 'finished' };

/** Premier jour d'une neuvaine pour une fête : neuf jours, le dernier selon `end`. */
export const computeNovenaStart = (feastDate: string, end: NovenaEnd): string =>
  addDays(feastDate, end === 'eve' ? -NOVENA_LENGTH : 1 - NOVENA_LENGTH);

/** Neuvième jour. */
export const findLastDay = (firstDay: string): string => addDays(firstDay, NOVENA_LENGTH - 1);

/** Jour de la neuvaine, d'après la date. */
export function findNovenaDay({ firstDay }: Pick<Novena, 'firstDay'>, today: string): NovenaProgress {
  if (today < firstDay) return { kind: 'notBegun' };
  for (let day = 1; day <= NOVENA_LENGTH; day += 1) {
    if (addDays(firstDay, day - 1) === today) return { kind: 'day', day };
  }
  return { kind: 'finished' };
}

/**
 * Rappels d'une neuvaine : un par jour, passés compris, car le plan ôte lui-même ce qui est passé. Aucun sans heure.
 * L'identifiant est donné tel quel au téléphone : « novena:<clé>:<jour> ».
 */
export function listNovenaReminders({ id, firstDay, reminder }: Novena): readonly DatedReminder[] {
  if (reminder === null) return [];
  return Array.from({ length: NOVENA_LENGTH }, (_, index) => {
    const date = addDays(firstDay, index);
    return { id: `novena:${id}:${date}`, target: { kind: 'novena', novena: id }, date, time: reminder };
  });
}

/** « Changer de jour » : aujourd'hui devient le jour demandé, les autres suivent. */
export const moveNovenaToDay = (novena: Novena, day: number, today: string): Novena => ({
  ...novena,
  firstDay: addDays(today, 1 - day),
});

/**
 * Premiers jours au choix, dans l'ordre. Pour une fête : du neuvième jour avant elle au huitième, ou jusqu'à
 * aujourd'hui si elle est plus proche. Sans fête : neuf jours à partir d'aujourd'hui. Jamais une neuvaine déjà finie :
 * minuit peut passer pendant qu'on choisit.
 */
export function listFirstDays(feastDate: string | null, today: string): readonly [string, ...string[]] {
  const usual = feastDate === null ? today : computeNovenaStart(feastDate, 'eve');
  const oldest = addDays(today, 1 - NOVENA_LENGTH);
  const first = usual < oldest ? oldest : usual;
  const nextDay = addDays(usual, feastDate === null ? NOVENA_LENGTH - 1 : 1);
  const last = nextDay > today ? nextDay : today;
  const days: [string, ...string[]] = [first];
  for (let day = addDays(first, 1); day <= last; day = addDays(day, 1)) days.push(day);
  return days;
}
