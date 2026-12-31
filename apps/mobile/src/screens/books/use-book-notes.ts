import { useSyncExternalStore } from 'react';
import { preferences } from '../../preferences/store';
import { createStoredSession } from '../../preferences/stored-session';
import { sayFullMarks } from '../bible/use-bible-notes';
import { BOOK_NOTES_KEY, outgrowsBookNotes, parseBookNotes, type BookNotes } from './book-notes';

/** Une seule session pour toute l'app. L'effacement des données appelle `reloadBookNotes`. */
const session = createStoredSession(preferences, {
  ...{ key: BOOK_NOTES_KEY, parse: parseBookNotes },
  ...{ refuses: outgrowsBookNotes, onRefused: sayFullMarks },
});

export const reloadBookNotes = (): void => session.reload();

/** @returns Faux si le changement n'a pas pu être gardé, ou s'il est refusé : l'app dit alors que la réserve est pleine. */
export const changeBookNotes = (edit: (notes: BookNotes) => BookNotes): boolean => session.change(edit);

/** Surlignages, signets et notes des livres ; `changeBookNotes` les change. */
export const useBookNotes = (): BookNotes => useSyncExternalStore(session.subscribe, session.get);
