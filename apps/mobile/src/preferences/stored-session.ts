/** Enregistrement vivant de la base des préférences, écrit à chaque changement. Module pur, le stockage en argument. */
import type { PreferencesStore } from './store.ts';
import { readStoredJson, writeStoredJson } from './stored-json.ts';

export type StoredSession<Value> = {
  get(): Value;
  /** @returns De quoi se désabonner. */
  subscribe(listener: () => void): () => void;
  /**
   * @returns Faux si le changement n'a pas pu être gardé : il ne vaut alors que cette fois ; ou s'il est refusé, et rien ne
   * change alors.
   */
  change(edit: (value: Value) => Value): boolean;
  /** Relit l'enregistrement, après un effacement ou une restauration. */
  reload(): void;
};

type StoredKind<Value> = {
  readonly key: string;
  readonly parse: (stored: unknown) => Value;
  /** Vrai pour un changement que l'app n'accepte pas. */
  readonly refuses: (value: Value, next: Value) => boolean;
  readonly onRefused: () => void;
};

export function createStoredSession<Value>(
  store: PreferencesStore,
  { key, parse, refuses, onRefused }: StoredKind<Value>,
): StoredSession<Value> {
  const load = () => parse(readStoredJson(store, key));
  let value = load();
  const listeners = new Set<() => void>();
  const publish = (next: Value) => {
    value = next;
    for (const listener of listeners) listener();
  };
  return {
    get: () => value,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    change(edit) {
      const next = edit(value);
      if (next === value) return true;
      if (refuses(value, next)) {
        onRefused();
        return false;
      }
      const isKept = writeStoredJson(store, key, next);
      publish(next);
      return isKept;
    },
    reload: () => publish(load()),
  };
}
