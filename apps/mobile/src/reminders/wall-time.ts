/**
 * Heure de la montre : lecture, comparaison, heures silencieuses, passage à un instant (ADR 0012, section 6.2).
 * Module pur, l'horloge en argument.
 *
 * Un rappel est à une heure de la montre, pas à un instant : 7 h reste 7 h après un changement d'heure ou un vol.
 * L'instant ne se calcule qu'au moment de confier un rappel daté au téléphone.
 */
import { parseCivilDate } from '@vigilia/liturgy-engine';
import { todayInPhoneTimeZone } from '../liturgy/day-view.ts';
import { isRecord } from '../preferences/stored-json.ts';
import type { QuietHours, WallTime } from './reminders.ts';

/** Jour et heure de la montre. */
export type WallMoment = { readonly date: string; readonly time: WallTime };

const MINUTES_IN_HOUR = 60;

const isWholeBelow = (value: unknown, end: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < end;

/** Heure lue depuis un enregistrement de forme inconnue, de 0 h 00 à 23 h 59 ; sinon `null`. */
export function parseWallTime(stored: unknown): WallTime | null {
  if (!isRecord(stored)) return null;
  const { hour, minute } = stored;
  return isWholeBelow(hour, 24) && isWholeBelow(minute, MINUTES_IN_HOUR) ? { hour, minute } : null;
}

const countMinutes = ({ hour, minute }: WallTime): number => hour * MINUTES_IN_HOUR + minute;

/** Ordre de deux moments de la montre : négatif si le premier vient avant, 0 s'ils sont égaux. */
export function compareWallMoments(first: WallMoment, second: WallMoment): number {
  if (first.date !== second.date) return first.date < second.date ? -1 : 1;
  return countMinutes(first.time) - countMinutes(second.time);
}

/** Vrai dans les heures silencieuses, début compris, fin exclue. Deux heures égales : aucune heure silencieuse. */
export function isInQuietHours(time: WallTime, quietHours: QuietHours | null): boolean {
  if (quietHours === null) return false;
  const [now, from, to] = [time, quietHours.from, quietHours.to].map(countMinutes) as [
    number,
    number,
    number,
  ];
  return from <= to ? now >= from && now < to : now >= from || now < to;
}

/** Jour et heure que montre le téléphone, dans son fuseau. */
export function readWallMoment(now: Date): WallMoment {
  return { date: todayInPhoneTimeZone(now), time: { hour: now.getHours(), minute: now.getMinutes() } };
}

/**
 * Instant où la montre dira ce jour et cette heure, dans le fuseau du téléphone.
 *
 * Changement d'heure : une heure qui n'existe pas est repoussée d'autant (2 h 30 devient 3 h 30) ; une heure qui
 * existe deux fois donne la première. L'instant peut donc être passé quand la montre, revenue en arrière, l'annonce
 * encore : ne pas confier au téléphone un instant passé.
 * @param date Jour : « 2027-03-28 ».
 * @throws RangeError si le jour n'existe pas : sans ce contrôle, le 29 février deviendrait le 1er mars.
 */
export function toInstant(date: string, time: WallTime): Date {
  const { year, month, day } = parseCivilDate(date);
  return new Date(year, month - 1, day, time.hour, time.minute);
}
