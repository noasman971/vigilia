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

/**
 * Garde une valeur tout de suite. Un échec (téléphone plein) est noté : elle ne vaudra que cette fois.
 * @returns Faux si rien n'a été gardé : un écran dont le travail se perdrait doit le dire.
 */
export function writeStoredJson(store: PreferencesStore, key: string, value: unknown): boolean {
  try {
    store.set(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn('Préférence non gardée.', error);
    return false;
  }
}

/** Vrai pour un objet JSON : ni tableau, ni `null`. */
export const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Clé courte et sans surprise : elle sert aussi d'adresse, et d'identifiant pour le téléphone. */
const STORED_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/** Vrai pour une clé d'objet gardé (« salve-regina ») : lettres, chiffres, tirets, 64 signes au plus. */
export const isStoredId = (value: unknown): value is string =>
  typeof value === 'string' && STORED_ID_PATTERN.test(value);

/** Liste relue : ce qui se garde, et combien d'éléments ont été laissés de côté. */
export type StoredList<Item> = { readonly kept: readonly Item[]; readonly leftAside: number };

/**
 * Lit une liste élément par élément : un élément abîmé ne fait pas perdre les autres. Est laissé de côté ce que
 * `readItem` refuse, ce qui reprend la clé d'un élément déjà gardé, et ce qui dépasse `limit`.
 * @param stored Liste de forme inconnue. Absente, elle est vide ; autre chose qu'une liste compte pour un.
 * @param readItem Élément lu, ou `null` si sa forme ne convient pas.
 */
export function readStoredList<Item extends { readonly id: string }>(
  stored: unknown,
  readItem: (item: unknown) => Item | null,
  limit: number,
): StoredList<Item> {
  if (stored === undefined || stored === null) return { kept: [], leftAside: 0 };
  if (!Array.isArray(stored)) return { kept: [], leftAside: 1 };
  const kept = new Map<string, Item>();
  for (const entry of stored as readonly unknown[]) {
    const item = kept.size < limit ? readItem(entry) : null;
    if (item !== null && !kept.has(item.id)) kept.set(item.id, item);
  }
  return { kept: [...kept.values()], leftAside: stored.length - kept.size };
}
