/**
 * Position de lecture gardée, pour reprendre après une interruption. Module pur, le stockage en argument.
 *
 * Un bloc et la part déjà lue, pas des pixels : la position tient si la taille du texte a changé.
 */
import type { PreferencesStore } from './store.ts';
import { readStoredJson, writeStoredJson } from './stored-json.ts';

export type ReadingPosition = {
  /** Jour de la messe lue : « 2026-12-23 ». */
  readonly date: string;
  readonly massNumber: number;
  readonly blockId: string;
  /** Part du bloc déjà passée. */
  readonly part: number;
  /** Heure de l'enregistrement, en millisecondes (`Date.now()`). */
  readonly savedAt: number;
};

const READING_POSITION_KEY = 'reading-position.v1';
/** Au-delà, l'app s'ouvre sur Aujourd'hui (durée à valider par le propriétaire). */
const RESUME_LIMIT_MS = 3 * 60 * 60 * 1000;

/**
 * Dit si une place gardée à cette heure se reprend encore. Une heure future (horloge changée) ne se reprend pas.
 * Même durée pour la messe et pour le chapelet (ADR 0012, point 17, à valider).
 */
export function isStillResumable(savedAt: number, now: number): boolean {
  const elapsed = now - savedAt;
  return elapsed >= 0 && elapsed < RESUME_LIMIT_MS;
}

/** Position lue depuis un enregistrement de forme inconnue, ou `null` si un champ ne convient pas. */
export function parseReadingPosition(stored: unknown): ReadingPosition | null {
  if (typeof stored !== 'object' || stored === null) return null;
  const { date, massNumber, blockId, part, savedAt } = stored as Readonly<Record<string, unknown>>;
  if (typeof date !== 'string' || typeof blockId !== 'string') return null;
  if (typeof massNumber !== 'number' || typeof part !== 'number' || typeof savedAt !== 'number') return null;
  return { date, massNumber, blockId, part, savedAt };
}

/** Garde la position, tout de suite. */
export function saveReadingPosition(store: PreferencesStore, position: ReadingPosition): void {
  writeStoredJson(store, READING_POSITION_KEY, position);
}

/** Oublie la position. Un échec du stockage est noté, sans plus : elle ne sera pas reprise pour autant. */
export function forgetReadingPosition(store: PreferencesStore): void {
  try {
    store.remove(READING_POSITION_KEY);
  } catch (error) {
    console.warn('Position de lecture non effacée.', error);
  }
}

/**
 * Efface une position qui ne se reprendra plus : trop ancienne, d'un jour passé, illisible, ou dans le futur (horloge
 * changée). Celle de la messe de demain reste : la messe de minuit se reprend passé minuit.
 * @param today Jour courant : « 2026-12-23 ».
 * @param now Heure courante, en millisecondes.
 */
export function forgetStalePosition(store: PreferencesStore, today: string, now: number): void {
  const position = parseReadingPosition(readStoredJson(store, READING_POSITION_KEY));
  if (position !== null && position.date >= today && isStillResumable(position.savedAt, now)) return;
  forgetReadingPosition(store);
}

/**
 * Position à reprendre : une messe d'aujourd'hui, quittée depuis moins de trois heures.
 * @param today Jour courant : « 2026-12-23 ».
 * @param now Heure courante, en millisecondes.
 * @returns `null` s'il n'y a rien à reprendre.
 */
export function loadResumablePosition(
  store: PreferencesStore,
  today: string,
  now: number,
): ReadingPosition | null {
  const position = parseReadingPosition(readStoredJson(store, READING_POSITION_KEY));
  if (position === null || position.date !== today) return null;
  return isStillResumable(position.savedAt, now) ? position : null;
}
