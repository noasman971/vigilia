/**
 * Valeurs JSON gardées sur le téléphone. Ni une lecture ni une écriture manquée n'arrête l'app. Le journal ne dit
 * pas laquelle : une clé peut nommer une prière.
 */
import type { PreferencesStore } from './store.ts';

/** Valeur gardée sous une clé, de forme inconnue ; `null` si elle manque ou si elle est illisible. */
export function readStoredJson(store: PreferencesStore, key: string): unknown {
  try {
    const text = store.get(key);
    return text === null ? null : JSON.parse(text);
  } catch (error) {
    console.warn('Préférence illisible.', error);
    return null;
  }
}

/** Garde une valeur tout de suite. Un échec (téléphone plein) est noté : elle ne vaudra que cette fois. */
export function writeStoredJson(store: PreferencesStore, key: string, value: unknown): void {
  try {
    store.set(key, JSON.stringify(value));
  } catch (error) {
    console.warn('Préférence non gardée.', error);
  }
}
