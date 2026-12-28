/** Surlignages, signets et notes vivants, écrits à chaque changement. Module pur, le stockage en argument. */
import type { PreferencesStore } from '../../preferences/store.ts';
import { readStoredJson, writeStoredJson } from '../../preferences/stored-json.ts';
import { BIBLE_NOTES_KEY, outgrows, parseBibleNotes, type BibleNotes } from './bible-notes.ts';
import { addFormerNotes, FORMER_NOTES_KEY, type LineNumbers } from './former-notes.ts';

export type BibleNotesSession = {
  get(): BibleNotes;
  /** @returns De quoi se désabonner. */
  subscribe(listener: () => void): () => void;
  /**
   * @returns Faux si le changement n'a pas pu être gardé : il ne vaut alors que cette fois ; ou s'il est refusé, la réserve
   * étant pleine : rien ne change alors, et `onFull` le dit.
   */
  change(edit: (notes: BibleNotes) => BibleNotes): boolean;
  /**
   * Reprend le premier enregistrement, s'il y en a un, puis l'ôte. Sans effet ensuite. Un psaume marqué qui ne se lit
   * pas : tout attend le prochain lancement, car ses marques n'auraient pas de verset.
   */
  takeFormerNotes(listNumbers: LineNumbers): void;
  /** Relit l'enregistrement, après un effacement ou une restauration. */
  reload(): void;
};

/** @param onFull Prévenu quand une marque de plus est refusée. */
export function createBibleNotesSession(
  store: PreferencesStore,
  onFull: () => void = () => {},
): BibleNotesSession {
  const load = () => parseBibleNotes(readStoredJson(store, BIBLE_NOTES_KEY));
  let notes = load();
  const listeners = new Set<() => void>();
  const publish = (next: BibleNotes) => {
    notes = next;
    for (const listener of listeners) listener();
  };
  const keep = (next: BibleNotes): boolean => {
    if (next === notes) return true;
    const isKept = writeStoredJson(store, BIBLE_NOTES_KEY, next);
    publish(next);
    return isKept;
  };
  const change = (edit: (notes: BibleNotes) => BibleNotes): boolean => {
    const next = edit(notes);
    if (!outgrows(notes, next)) return keep(next);
    onFull();
    return false;
  };
  return {
    get: () => notes,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    change,
    takeFormerNotes(listNumbers) {
      const former = readStoredJson(store, FORMER_NOTES_KEY);
      if (former === null) return;
      let isWhole = true;
      const listReadNumbers: LineNumbers = (psalm) => {
        const numbers = listNumbers(psalm);
        isWhole &&= numbers.length > 0;
        return numbers;
      };
      const next = addFormerNotes(notes, former, listReadNumbers);
      // Ôté seulement une fois le nouveau gardé : un téléphone plein ne fait rien perdre.
      if (!isWhole || !keep(next)) return;
      try {
        store.remove(FORMER_NOTES_KEY);
      } catch (error) {
        console.warn('Ancien enregistrement de la Bible gardé.', error);
      }
    },
    reload: () => publish(load()),
  };
}
