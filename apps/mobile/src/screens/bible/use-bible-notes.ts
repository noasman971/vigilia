import { useSyncExternalStore } from 'react';
import { preferences } from '../../preferences/store';
import type { BibleNotes } from './bible-notes';
import { createBibleNotesSession } from './bible-notes-session';

/** Une seule session pour toute l'app. L'effacement des données appelle `reloadBibleNotes`. */
const session = createBibleNotesSession(preferences);

export const reloadBibleNotes = (): void => session.reload();

/** @returns Faux si le changement n'a pas pu être gardé. */
export const changeBibleNotes = (edit: (notes: BibleNotes) => BibleNotes): boolean => session.change(edit);

/** Surlignages, signets, notes et dernier psaume ; `changeBibleNotes` les change. */
export const useBibleNotes = (): BibleNotes => useSyncExternalStore(session.subscribe, session.get);
