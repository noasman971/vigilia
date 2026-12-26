/** Surlignages, signets et notes vivants, écrits à chaque changement. Module pur, le stockage en argument. */
import type { PreferencesStore } from '../../preferences/store.ts';
import { readStoredJson, writeStoredJson } from '../../preferences/stored-json.ts';
import { BIBLE_NOTES_KEY, parseBibleNotes, type BibleNotes } from './bible-notes.ts';

export type BibleNotesSession = {
  get(): BibleNotes;
  /** @returns De quoi se désabonner. */
  subscribe(listener: () => void): () => void;
  /** @returns Faux si le changement n'a pas pu être gardé : il ne vaut alors que cette fois. */
  change(edit: (notes: BibleNotes) => BibleNotes): boolean;
  /** Relit l'enregistrement, après un effacement ou une restauration. */
  reload(): void;
};

export function createBibleNotesSession(store: PreferencesStore): BibleNotesSession {
  const load = () => parseBibleNotes(readStoredJson(store, BIBLE_NOTES_KEY));
  let notes = load();
  const listeners = new Set<() => void>();
  const publish = (next: BibleNotes) => {
    notes = next;
    for (const listener of listeners) listener();
  };
  return {
    get: () => notes,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    change(edit) {
      const next = edit(notes);
      if (next === notes) return true;
      const isKept = writeStoredJson(store, BIBLE_NOTES_KEY, next);
      publish(next);
      return isKept;
    },
    reload: () => publish(load()),
  };
}
