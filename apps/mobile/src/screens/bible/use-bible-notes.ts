import type { TextLookup } from '@vigilia/content-reader';
import { useSyncExternalStore } from 'react';
import { preferences } from '../../preferences/store';
import { say } from '../../ui/brief-notice';
import type { BibleNotes } from './bible-notes';
import { createBibleNotesSession } from './bible-notes-session';
import { listLineNumbers } from './psalter';

/** Dit quand une marque de plus est refusée (`MAX_MARKS`). */
export const FULL_MARKS = `Vous avez déjà 3${String.fromCharCode(0xa0)}000 marques. Ôtez-en une pour en ajouter une autre.`;
/** Le temps de lire cette phrase, en ms. */
const FULL_MARKS_SHOWN = 5000;

export const sayFullMarks = (): void => say(FULL_MARKS, FULL_MARKS_SHOWN);

/** Une seule session pour toute l'app. L'effacement des données appelle `reloadBibleNotes`. */
const session = createBibleNotesSession(preferences, sayFullMarks);

export const reloadBibleNotes = (): void => session.reload();

/** @returns Faux si le changement n'a pas pu être gardé, ou s'il est refusé : l'app dit alors que la réserve est pleine. */
export const changeBibleNotes = (edit: (notes: BibleNotes) => BibleNotes): boolean => session.change(edit);

/** Reprend les marques posées quand l'app n'avait que le psautier latin. */
export const takeFormerNotes = (texts: TextLookup): void =>
  session.takeFormerNotes((psalm) => listLineNumbers(texts, psalm));

/** Version choisie, dernier chapitre, surlignages, signets et notes ; `changeBibleNotes` les change. */
export const useBibleNotes = (): BibleNotes => useSyncExternalStore(session.subscribe, session.get);
