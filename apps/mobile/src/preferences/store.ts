/**
 * Préférences gardées sur le téléphone, par clé, en accès synchrone.
 *
 * `expo-sqlite/kv-store` plutôt que MMKV : MMKV est un module natif qu'Expo Go n'a pas. L'interface permet
 * d'en changer sans toucher aux écrans.
 */
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import { SQLiteStorage } from 'expo-sqlite/kv-store';
import { createSetAll, type SetAll } from './set-all';
import type { AppSettings } from './settings';
import { loadSettings } from './stored-settings';

export interface PreferencesStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  /** Écrit plusieurs valeurs, ou aucune. */
  readonly setAll: SetAll;
  remove(key: string): void;
  clear(): void;
}

const DATABASE_NAME = 'preferences';

/**
 * Fait vraiment disparaître ce qu'on efface : sans ce réglage, SQLite retire la ligne et laisse son contenu
 * lisible dans le fichier. Il vaut pour `storage`, car expo-sqlite partage la connexion d'un même fichier ;
 * elle reste ouverte pour cela.
 */
function openWithSecureDeletion(): SQLiteDatabase | null {
  try {
    const database = openDatabaseSync(DATABASE_NAME);
    database.execSync('PRAGMA secure_delete = ON');
    return database;
  } catch (error) {
    console.warn('Effacement sûr non activé.', error);
    return null;
  }
}

export const securedDatabase = openWithSecureDeletion();

const storage = new SQLiteStorage(DATABASE_NAME);

export const preferences: PreferencesStore = {
  get: (key) => storage.getItemSync(key),
  set: (key, value) => storage.setItemSync(key, value),
  // La même connexion que `storage` : ses écritures entrent dans cette transaction.
  setAll: createSetAll(
    securedDatabase === null ? null : (task) => securedDatabase.withTransactionSync(task),
    (key, value) => storage.setItemSync(key, value),
  ),
  remove: (key) => void storage.removeItemSync(key),
  clear: () => void storage.clearSync(),
};

/** Réglages gardés, avant tout rendu : le bon thème dès la première image. */
export function readStoredSettings(): AppSettings {
  return loadSettings(preferences);
}
