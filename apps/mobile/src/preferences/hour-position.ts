/**
 * Place gardée dans une heure de l'office, pour reprendre après une interruption. Pur, le stockage en argument.
 *
 * Une seule place, et rien d'autre : ni heure finie, ni compte des heures dites. Lue jusqu'au bout, une heure oublie la
 * sienne (`screens/office/use-hour-place.ts`) : le téléphone ne garde pas qu'elle a été dite. L'heure de la veille se reprend passé
 * minuit : des Complies commencées à 23 h 50 ne se perdent pas (`docs/parcours-utilisateur.md`). La place dit son livre :
 * celle du Petit Office ne se reprend jamais dans l'office du jour.
 */
import { OFFICE_HOURS, type OfficeHour } from '@vigilia/liturgy-engine';
import { addDays } from '../liturgy/day-view.ts';
import { DEFAULT_BOOK, isOfficeBook, type OfficeBook } from '../liturgy/office-book.ts';
import { isStillResumable } from './reading-position.ts';
import type { PreferencesStore } from './store.ts';
import { readStoredJson, writeStoredJson } from './stored-json.ts';

export type HourPosition = {
  /** Jour de l'heure lue : « 2026-12-23 ». */
  readonly date: string;
  readonly hour: OfficeHour;
  readonly book: OfficeBook;
  readonly blockId: string;
  /** Part du bloc déjà passée. */
  readonly part: number;
  /** Heure de l'enregistrement, en millisecondes (`Date.now()`). */
  readonly savedAt: number;
};

const HOUR_POSITION_KEY = 'hour-place.v1';

const isOfficeHour = (value: unknown): value is OfficeHour => OFFICE_HOURS.some((hour) => hour === value);

/** Place lue depuis un enregistrement de forme inconnue, ou `null` si un champ ne convient pas. */
export function parseHourPosition(stored: unknown): HourPosition | null {
  if (typeof stored !== 'object' || stored === null) return null;
  // Une place gardée avant le Petit Office n'a pas de livre : elle est de l'office du jour.
  const {
    date,
    hour,
    book = DEFAULT_BOOK,
    blockId,
    part,
    savedAt,
  } = stored as Readonly<Record<string, unknown>>;
  if (typeof date !== 'string' || !isOfficeHour(hour) || typeof blockId !== 'string') return null;
  if (typeof part !== 'number' || typeof savedAt !== 'number' || !isOfficeBook(book)) return null;
  return { date, hour, book, blockId, part, savedAt };
}

/** Garde la place, tout de suite. */
export function saveHourPosition(store: PreferencesStore, position: HourPosition): void {
  writeStoredJson(store, HOUR_POSITION_KEY, position);
}

/** Oublie la place. Un échec du stockage est noté, sans plus : elle ne sera pas reprise pour autant. */
export function forgetHourPosition(store: PreferencesStore): void {
  try {
    store.remove(HOUR_POSITION_KEY);
  } catch (error) {
    console.warn('Place non effacée.', error);
  }
}

/** Vrai si l'heure de ce jour se reprend encore : celle d'aujourd'hui, ou de la veille. */
export const isResumableDay = (date: string, today: string): boolean =>
  date === today || date === addDays(today, -1);

/**
 * Place à reprendre : une heure d'aujourd'hui ou de la veille, quittée depuis moins de trois heures.
 * @param today Jour courant : « 2026-12-23 ».
 * @param now Heure courante, en millisecondes.
 * @returns `null` s'il n'y a rien à reprendre.
 */
export function loadResumableHour(store: PreferencesStore, today: string, now: number): HourPosition | null {
  const position = parseHourPosition(readStoredJson(store, HOUR_POSITION_KEY));
  if (position === null || !isResumableDay(position.date, today)) return null;
  return isStillResumable(position.savedAt, now) ? position : null;
}

/** La même, et oublie au passage une place qui ne se reprendra plus. À appeler au lancement. */
export function takeResumableHour(store: PreferencesStore, today: string, now: number): HourPosition | null {
  const position = loadResumableHour(store, today, now);
  if (position === null) forgetHourPosition(store);
  return position;
}
