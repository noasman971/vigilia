import { useCallback } from 'react';
import { isNewLectio, LECTIO_DAYS } from '../../companion/diary';
import { toGravure } from '../../companion/texts';
import { useDiary } from '../../companion/use-diary';
import { useLectioPlan } from '../../companion/use-texts';
import type { GravureName } from '../../gravures/gravure-names';
import { useLibrary } from '../../library/library-context';
import type { BookId } from '../../library/library-types';
import { isPortrait } from '../../personal/personal-session';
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

/** Où en est la lectio, pour une tuile ou un bandeau ; `null` si l'app n'a pas le plan. */
export function useLectioSummary(): LectioSummary | null {
  const plan = useLectioPlan();
  const diary = useDiary();
  const findBook = useFindBook();
  if (plan === null) return null;
  if (isNewLectio(diary)) return { gravure: 'cahier', text: 'Prier avec la Bible, un passage par jour' };
  if (diary.lectio.day > LECTIO_DAYS) return { gravure: 'christ-roi', text: 'Toute la Bible est lue' };
  const day = readLectioDay(plan, diary.lectio.day);
  if (day === null) return null;
  return {
    gravure: toGravure(day.gravure, isPortrait),
    text: `Jour ${diary.lectio.day} : ${nameOldPassages(day, findBook)}, puis ${namePassage(day.new, findBook)}`,
  };
}
