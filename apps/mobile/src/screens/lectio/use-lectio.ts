import type { Href } from 'expo-router';
import { useCallback } from 'react';
import { isNewLectio, LECTIO_DAYS } from '../../companion/diary';
import { getLectioPlan } from '../../companion/lectio-plan';
import { toGravure } from '../../companion/texts';
import { useDiary } from '../../companion/use-diary';
import { useHasLectio } from '../../companion/use-texts';
import type { GravureName } from '../../gravures/gravure-names';
import { useLibrary } from '../../library/library-context';
import type { BookId } from '../../library/library-types';
import { useToday } from '../../liturgy/use-today';
import { isPortrait } from '../../personal/personal-session';
import { writeSummary } from '../day-lectio/day-lectio-words';
import { useDayMeditations, useLectioOfDay } from '../day-lectio/use-day-lectio';
import { nameOldPassages, namePassage, readLectioDay } from './lectio-words';

/** Livre de la bibliothèque, par sa clé. */
export function useFindBook() {
  const library = useLibrary();
  return useCallback((id: BookId) => library?.books.find((book) => book.id === id), [library]);
}

export type LectioSummary = {
  readonly gravure: GravureName;
  /** « Jour 12 : Exode 1 à 3, puis Saint Matthieu 12 ». */
  readonly text: string;
};

/** Adresse du plan de 260 jours : l'accueil de la lectio, ou la page d'à côté quand l'app a aussi celle du jour. */
export const usePlanAddress = (): Href => (useDayMeditations().length > 0 ? '/lectio/plan' : '/lectio');

/** La lectio du jour, pour une tuile ou un bandeau : son titre, sa gravure ; `null` : cette app n'a que le plan. */
export function useDayLectioSummary(): LectioSummary | null {
  const lectio = useLectioOfDay(useToday());
  if (lectio === null) return null;
  return {
    gravure: toGravure(lectio.meditation?.gravure ?? 'cahier', isPortrait),
    text: writeSummary(lectio),
  };
}

/**
 * Où en est le plan de la lectio, pour une tuile ou un bandeau ; `null` si la bibliothèque n'a pas de Bible où la lire. Le plan ne se
 * lit, ou ne se calcule, que pour une lectio en cours : ni avant le premier jour, ni après le dernier.
 */
export function usePlanSummary(): LectioSummary | null {
  const library = useLibrary();
  const hasLectio = useHasLectio();
  const diary = useDiary();
  const findBook = useFindBook();
  if (!hasLectio) return null;
  if (isNewLectio(diary)) return { gravure: 'cahier', text: 'Prier avec la Bible, un passage par jour' };
  if (diary.lectio.day > LECTIO_DAYS) return { gravure: 'christ-roi', text: 'Toute la Bible est lue' };
  const day = readLectioDay(getLectioPlan(library), diary.lectio.day);
  if (day === null) return null;
  return {
    gravure: toGravure(day.gravure, isPortrait),
    text: `Jour ${diary.lectio.day} : ${nameOldPassages(day, findBook)}, puis ${namePassage(day.new, findBook)}`,
  };
}
