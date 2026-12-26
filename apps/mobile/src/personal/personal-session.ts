/** État personnel vivant, écrit à chaque changement. Module pur, le stockage en argument. */
import { GRAVURE_RATIOS, type GravureName } from '../gravures/gravure-names.ts';
import type { PreferencesStore } from '../preferences/store.ts';
import { readStoredJson, writeStoredJson } from '../preferences/stored-json.ts';
import { parsePersonal, PERSONAL_KEY, type Personal } from './personal.ts';

/** Vrai pour un nom de gravure que l'app a. */
export const isPortrait = (name: string): name is GravureName => Object.hasOwn(GRAVURE_RATIOS, name);

export type PersonalSession = {
  get(): Personal;
  /** @returns De quoi se désabonner. */
  subscribe(listener: () => void): () => void;
  /** @returns Faux si le changement n'a pas pu être gardé : il ne vaut alors que cette fois. */
  change(edit: (personal: Personal) => Personal): boolean;
  /** Relit l'enregistrement, après un effacement ou une restauration. */
  reload(): void;
};

export function createPersonalSession(store: PreferencesStore): PersonalSession {
  const load = () => parsePersonal(readStoredJson(store, PERSONAL_KEY), isPortrait);
  let personal = load();
  const listeners = new Set<() => void>();
  const publish = (next: Personal) => {
    personal = next;
    for (const listener of listeners) listener();
  };
  return {
    get: () => personal,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    change(edit) {
      const next = edit(personal);
      if (next === personal) return true;
      const isKept = writeStoredJson(store, PERSONAL_KEY, next);
      publish(next);
      return isKept;
    },
    reload: () => publish(load()),
  };
}
