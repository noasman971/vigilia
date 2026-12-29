/** Neuvaines gardées sur le téléphone, jusqu'au neuvième jour. Pur, le stockage en argument. */
import type { PreferencesStore } from '../preferences/store.ts';
import {
  isRecord,
  isStoredId,
  readStoredJson,
  readStoredList,
  writeStoredJson,
  type StoredList,
} from '../preferences/stored-json.ts';
import { addDays } from '../liturgy/day-view.ts';
import { parseWallTime } from '../reminders/wall-time.ts';
import { findLastDay, findNovenaDay, MAX_NOVENAS, type Novena, type NovenaFeast } from './novena.ts';
import { findPrayer, type PrayerId } from './prayer-catalogue.ts';

/** Clé des neuvaines dans la base des préférences : une liste JSON, que la sauvegarde relit par `readNovenas`. */
export const NOVENAS_KEY = 'novenas.v1';

/** Vrai pour un jour qui existe et dont la neuvaine tient dans les années que le moteur calcule. */
function isUsableDay(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    findLastDay(value);
    return addDays(value, 0) === value;
  } catch {
    return false;
  }
}

/** Fête relue ; `undefined` si elle est abîmée. */
function readFeast(stored: unknown): NovenaFeast | null | undefined {
  if (stored === null) return null;
  if (!isRecord(stored)) return undefined;
  const { file, date } = stored;
  return typeof file === 'string' && isUsableDay(date) ? { file, date } : undefined;
}

/** Une prière que cette version n'a pas s'oublie ; la neuvaine reste. */
function readPrayers(stored: unknown): readonly PrayerId[] {
  if (!Array.isArray(stored)) return [];
  const known = (stored as readonly unknown[]).flatMap((id) => {
    const prayer = typeof id === 'string' ? findPrayer(id) : null;
    return prayer === null ? [] : [prayer.id];
  });
  return [...new Set(known)];
}

/** Une heure de rappel absente ou fausse se lit « sans rappel » ; la neuvaine reste. */
function readNovena(stored: unknown): Novena | null {
  if (!isRecord(stored)) return null;
  const { id, firstDay } = stored;
  const feast = readFeast(stored.feast);
  if (!isStoredId(id) || !isUsableDay(firstDay) || feast === undefined) return null;
  return {
    id,
    feast,
    firstDay,
    prayers: readPrayers(stored.prayers),
    reminder: parseWallTime(stored.reminder),
  };
}

/** Neuvaines d'une liste de forme inconnue : une neuvaine abîmée ne fait pas perdre les autres. */
export const readNovenas = (stored: unknown): StoredList<Novena> =>
  readStoredList(stored, readNovena, MAX_NOVENAS);

/**
 * Garde les neuvaines. Sans aucune, rien ne reste sur le téléphone.
 * @returns Faux si le téléphone a refusé : ce qui était gardé n'a pas changé, et l'écran doit le dire.
 */
export function saveNovenas(store: PreferencesStore, novenas: readonly Novena[]): boolean {
  if (novenas.length > 0) return writeStoredJson(store, NOVENAS_KEY, novenas);
  try {
    store.remove(NOVENAS_KEY);
    return true;
  } catch (error) {
    console.warn('Préférence non effacée.', error);
    return false;
  }
}

/** Neuvaines gardées, finies comprises, sans rien effacer. */
export const loadNovenas = (store: PreferencesStore): readonly Novena[] =>
  readNovenas(readStoredJson(store, NOVENAS_KEY)).kept;

/** Neuvaines en cours ou à venir. Une neuvaine finie s'efface au passage. */
export function takeCurrentNovenas(store: PreferencesStore, today: string): readonly Novena[] {
  const kept = loadNovenas(store);
  const current = kept.filter((novena) => findNovenaDay(novena, today).kind !== 'finished');
  if (current.length < kept.length) saveNovenas(store, current);
  return current;
}
