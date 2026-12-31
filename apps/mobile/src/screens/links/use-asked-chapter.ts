import { useLocalSearchParams } from 'expo-router';
import { readPassage, type BibleParams } from '../bible/bible-address';
import { resolveOpening, type Opening } from '../bible/opening';
import type { Shelf } from '../bible/shelf';
import { useBibleNotes } from '../bible/use-bible-notes';
import { useShelf } from '../bible/use-shelf';

/** Chapitre de la Bible que l'adresse demande ; `null` : aucune Bible ne l'a. */
export function useAskedChapter(): { readonly opening: Opening; readonly shelf: Shelf } | null {
  const passage = readPassage(useLocalSearchParams<BibleParams>());
  const shelf = useShelf();
  const notes = useBibleNotes();
  const opening = shelf === null || passage === null ? null : resolveOpening(shelf, notes, passage);
  return shelf === null || opening?.isAsked !== true ? null : { opening, shelf };
}
