// Préférences en mémoire, pour les tests.
import type { PreferencesStore } from '../../src/preferences/store.ts';

export function createMemoryStore(initial: Readonly<Record<string, string>> = {}) {
  const values = new Map(Object.entries(initial));
  const store: PreferencesStore = {
    get: (key) => values.get(key) ?? null,
    set: (key, value) => void values.set(key, value),
    remove: (key) => void values.delete(key),
    clear: () => values.clear(),
  };
  return { store, values };
}
