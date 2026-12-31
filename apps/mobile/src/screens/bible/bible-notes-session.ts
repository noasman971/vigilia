/** Surlignages, signets et notes vivants, écrits à chaque changement. Module pur, le stockage en argument. */
import type { PreferencesStore } from '../../preferences/store.ts';
import { readStoredJson } from '../../preferences/stored-json.ts';
import { createStoredSession, type StoredSession } from '../../preferences/stored-session.ts';
import { BIBLE_NOTES_KEY, outgrows, parseBibleNotes, type BibleNotes } from './bible-notes.ts';
import { addFormerNotes, FORMER_NOTES_KEY, type LineNumbers } from './former-notes.ts';

export type BibleNotesSession = StoredSession<BibleNotes> & {
  /**
   * Reprend le premier enregistrement, s'il y en a un, puis l'ôte. Sans effet ensuite. Un psaume marqué qui ne se lit
   * pas : tout attend le prochain lancement, car ses marques n'auraient pas de verset.
   */
  takeFormerNotes(listNumbers: LineNumbers): void;
};

/** @param onFull Prévenu quand une marque de plus est refusée (`outgrows`) : rien ne change alors. */
export function createBibleNotesSession(
  store: PreferencesStore,
  onFull: () => void = () => {},
): BibleNotesSession {
  let isTakingFormer = false;
  const session = createStoredSession(store, {
    key: BIBLE_NOTES_KEY,
    parse: parseBibleNotes,
    // Des marques déjà posées ne se perdent pas, même au-delà de la réserve.
    refuses: (notes, next) => !isTakingFormer && outgrows(notes, next),
    onRefused: onFull,
  });
  const keepAll = (next: BibleNotes): boolean => {
    isTakingFormer = true;
    const isKept = session.change(() => next);
    isTakingFormer = false;
    return isKept;
  };
  return {
    ...session,
    takeFormerNotes(listNumbers) {
      const former = readStoredJson(store, FORMER_NOTES_KEY);
      if (former === null) return;
      let isWhole = true;
      const listReadNumbers: LineNumbers = (psalm) => {
        const numbers = listNumbers(psalm);
        isWhole &&= numbers.length > 0;
        return numbers;
      };
      const next = addFormerNotes(session.get(), former, listReadNumbers);
      // Ôté seulement une fois le nouveau gardé : un téléphone plein ne fait rien perdre.
      if (!isWhole || !keepAll(next)) return;
      try {
        store.remove(FORMER_NOTES_KEY);
      } catch (error) {
        console.warn('Ancien enregistrement de la Bible gardé.', error);
      }
    },
  };
}
