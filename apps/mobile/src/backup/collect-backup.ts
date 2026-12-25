/** Ce qu'une sauvegarde prend sur le téléphone. Module pur, le stockage en argument. */
import type { Novena } from '../devotions/novena.ts';
import { NOVENAS_KEY, readNovenas } from '../devotions/stored-novenas.ts';
import type { AppSettings } from '../preferences/settings.ts';
import type { PreferencesStore } from '../preferences/store.ts';
import { parseReminderSettings, REMINDERS_KEY } from '../reminders/stored-reminders.ts';
import type { BackupContent } from './backup-file.ts';

/** Valeur gardée ; `null` si elle manque ou si elle est abîmée. */
function readStored(store: PreferencesStore, key: string): unknown {
  const text = store.get(key);
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Réglages, rappels et neuvaines, tels que l'app les montre : un enregistrement abîmé vaut vide ici aussi.
 * @param settings Réglages vivants : le téléphone a pu refuser d'écrire le dernier changement.
 * @throws Si le stockage ne répond pas : mieux vaut aucun fichier qu'un fichier incomplet qui ne le dit pas.
 */
export function collectBackup(store: PreferencesStore, settings: AppSettings): BackupContent<Novena> {
  return {
    settings,
    reminders: parseReminderSettings(readStored(store, REMINDERS_KEY)).settings,
    novenas: readNovenas(readStored(store, NOVENAS_KEY)).kept,
  };
}
