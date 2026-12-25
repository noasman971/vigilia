// Préférences en mémoire, pour les tests.
import { createSetAll, type RunInTransaction } from '../../src/preferences/set-all.ts';
import type { PreferencesStore } from '../../src/preferences/store.ts';

export function createMemoryStore(initial: Readonly<Record<string, string>> = {}) {
  const values = new Map(Object.entries(initial));
  const runInTransaction: RunInTransaction = (task) => {
    const before = [...values];
    try {
      task();
    } catch (error) {
      values.clear();
      for (const [key, value] of before) values.set(key, value);
      throw error;
    }
  };
  const store: PreferencesStore = {
    get: (key) => values.get(key) ?? null,
    set: (key, value) => void values.set(key, value),
    // Par `store.set` : un test qui le fait échouer fait échouer aussi l'écriture groupée.
    setAll: createSetAll(runInTransaction, (key, value) => store.set(key, value)),
    remove: (key) => void values.delete(key),
    clear: () => values.clear(),
  };
  return { store, values };
}
