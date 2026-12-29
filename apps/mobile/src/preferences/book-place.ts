/**
 * Place gardée dans chaque livre : on le rouvre où on l'a laissé. Pur, le stockage en argument. Rien d'autre : ni jour, ni liste
 * des chapitres lus.
 */
import type { PreferencesStore } from './store.ts';
import { isRecord, readStoredJson, writeStoredJson } from './stored-json.ts';

export type BookPlace = {
  /** « 3.21 ». */
  readonly chapter: string;
  /** Rang de la ligne dans son chapitre, depuis 0. */
  readonly line: number;
  /** Part de la ligne déjà passée. Pas des pixels : elle tient si la taille du texte change. */
  readonly part: number;
};

const BOOK_PLACES_KEY = 'book-places.v1';

function parseBookPlace(stored: unknown): BookPlace | null {
  if (!isRecord(stored)) return null;
  const { chapter, line, part } = stored;
  if (typeof chapter !== 'string' || typeof line !== 'number' || typeof part !== 'number') return null;
  if (!Number.isInteger(line) || line < 0 || part < 0 || part > 1) return null;
  return { chapter, line, part };
}

/** `null` : ce livre n'a pas été ouvert, ou sa place est illisible. */
export function loadBookPlace(store: PreferencesStore, book: string): BookPlace | null {
  const places = readStoredJson(store, BOOK_PLACES_KEY);
  return isRecord(places) ? parseBookPlace(places[book]) : null;
}

/** Garde la place, tout de suite. */
export function saveBookPlace(store: PreferencesStore, book: string, place: BookPlace): void {
  const places = readStoredJson(store, BOOK_PLACES_KEY);
  writeStoredJson(store, BOOK_PLACES_KEY, { ...(isRecord(places) ? places : {}), [book]: place });
}

/** Oublie la place dans chaque livre. */
export const forgetBookPlaces = (store: PreferencesStore): void => store.remove(BOOK_PLACES_KEY);
