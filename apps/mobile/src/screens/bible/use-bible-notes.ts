import type { TextLookup } from '@vigilia/content-reader';
import { useSyncExternalStore } from 'react';
import { preferences } from '../../preferences/store';
import type { BibleNotes } from './bible-notes';
import { createBibleNotesSession } from './bible-notes-session';
import { listLineNumbers } from './psalter';

/** Une seule session pour toute l'app. L'effacement des données appelle `reloadBibleNotes`. */
const session = createBibleNotesSession(preferences);

export const reloadBibleNotes = (): void => session.reload();

/** @returns Faux si le changement n'a pas pu être gardé. */
export const changeBibleNotes = (edit: (notes: BibleNotes) => BibleNotes): boolean => session.change(edit);

/** Reprend les marques posées quand l'app n'avait que le psautier latin. */
export const takeFormerNotes = (texts: TextLookup): void =>
  session.takeFormerNotes((psalm) => listLineNumbers(texts, psalm));

/** Version choisie, dernier chapitre, surlignages, signets et notes ; `changeBibleNotes` les change. */
export const useBibleNotes = (): BibleNotes => useSyncExternalStore(session.subscribe, session.get);
