/** Place gardée dans une messe : quand la reprendre, quand l'écrire. Pur, le stockage en argument. */
import { addDays, todayInPhoneTimeZone } from '../../liturgy/day-view.ts';
import {
  loadResumablePosition,
  saveReadingPosition,
  type ReadingPosition,
} from '../../preferences/reading-position.ts';
import type { PreferencesStore } from '../../preferences/store.ts';
import { loadSettings } from '../../preferences/stored-settings.ts';

/** Une messe : son jour, son numéro. */
export type MassAddress = { readonly date: string; readonly massNumber: number };

/** Lieu lu : un bloc, et la part déjà passée. */
export type MassPlace = Pick<ReadingPosition, 'blockId' | 'part'>;

/** Écart de part qu'une remise en page peut causer sans que personne ait défilé. */
const PART_TOLERANCE = 0.02;

const isPlaceInMass = (position: ReadingPosition, { date, massNumber }: MassAddress): boolean =>
  position.date === date && position.massNumber === massNumber;

/** Place à reprendre, si le réglage le veut : messe d'aujourd'hui, quittée depuis moins de trois heures. */
export function findResumablePlace(store: PreferencesStore, now: Date): ReadingPosition | null {
  if (!loadSettings(store).resumeReading) return null;
  return loadResumablePosition(store, todayInPhoneTimeZone(now), now.getTime());
}

/** Place à reprendre dans cette messe. */
export function findPlaceInMass(
  store: PreferencesStore,
  address: MassAddress,
  now: Date,
): ReadingPosition | null {
  const position = findResumablePlace(store, now);
  return position !== null && isPlaceInMass(position, address) ? position : null;
}

/** Vrai si le lecteur n'a pas bougé : une remise en page redonne la même place. */
export function isSamePlace(first: MassPlace | null, second: MassPlace): boolean {
  return first?.blockId === second.blockId && Math.abs(first.part - second.part) <= PART_TOLERANCE;
}

/**
 * Vrai si la place dans cette messe vaut d'être gardée : une seule place existe, et seule celle du jour se
 * reprend. La messe de demain compte aussi (messe de minuit), tant qu'aucune place d'aujourd'hui n'attend.
 */
export function isWorthKeeping(store: PreferencesStore, { date }: MassAddress, now: Date): boolean {
  const today = todayInPhoneTimeZone(now);
  if (date === today) return true;
  return date === addDays(today, 1) && findResumablePlace(store, now) === null;
}

/**
 * Note l'heure où l'on quitte cette messe : les trois heures partent de là, pas du dernier défilement. Sans
 * place gardée (« Effacer »), rien ne s'écrit.
 */
export function noteDeparture(store: PreferencesStore, address: MassAddress, now: Date): void {
  const position = findPlaceInMass(store, address, now);
  if (position !== null) saveReadingPosition(store, { ...position, savedAt: now.getTime() });
}
