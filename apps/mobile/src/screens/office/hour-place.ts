/** Place gardée dans une heure de l'office : quand la reprendre, quand l'écrire. Pur, le stockage en argument. */
import type { OfficeHour } from '@vigilia/liturgy-engine';
import { todayInPhoneTimeZone } from '../../liturgy/day-view.ts';
import {
  isResumableDay,
  loadResumableHour,
  saveHourPosition,
  type HourPosition,
} from '../../preferences/hour-position.ts';
import type { PreferencesStore } from '../../preferences/store.ts';
import { loadSettings } from '../../preferences/stored-settings.ts';
import { isAvailableHour } from './hours.ts';

/** Une heure de l'office : son jour, son nom. */
export type HourAddress = { readonly date: string; readonly hour: OfficeHour };

/** Clé de la page d'une heure : une autre heure, ou un autre jour, est une autre page. */
export const formatHourKey = ({ date, hour }: HourAddress): string => `${date}|${hour}`;

/** Place à reprendre, si le réglage le veut, dans une heure que l'app ouvre. */
export function findResumableHour(store: PreferencesStore, now: Date): HourPosition | null {
  if (!loadSettings(store).resumeReading) return null;
  const position = loadResumableHour(store, todayInPhoneTimeZone(now), now.getTime());
  return position !== null && isAvailableHour(position.hour) ? position : null;
}

/** Place à reprendre dans cette heure. */
export function findPlaceInHour(
  store: PreferencesStore,
  { date, hour }: HourAddress,
  now: Date,
): HourPosition | null {
  const position = findResumableHour(store, now);
  return position?.date === date && position.hour === hour ? position : null;
}

/** Vrai si la place dans cette heure vaut d'être gardée : une autre, plus ancienne ou à venir, ne se reprend pas. */
export const isWorthKeeping = ({ date }: HourAddress, now: Date): boolean =>
  isResumableDay(date, todayInPhoneTimeZone(now));

/**
 * Note l'heure où l'on quitte cette page : les trois heures partent de là, pas du dernier défilement. Sans place gardée
 * (« Effacer »), rien ne s'écrit.
 */
export function noteDeparture(store: PreferencesStore, address: HourAddress, now: Date): void {
  const position = findPlaceInHour(store, address, now);
  if (position !== null) saveHourPosition(store, { ...position, savedAt: now.getTime() });
}
