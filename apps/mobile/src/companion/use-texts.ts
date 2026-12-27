import { useMemo } from 'react';
import { useLibrary } from '../library/library-context';
import { readMassWords } from './mass-words';
import { readDayWords, readDevotions, readExamination, readLectioPlan, readRosaries } from './texts';

/** Prières en français, saints et livres ; `null` si la bibliothèque ne les a pas. */
export function useDevotions() {
  const library = useLibrary();
  return useMemo(() => readDevotions(library), [library]);
}

export function useExamination() {
  const library = useLibrary();
  return useMemo(() => readExamination(library), [library]);
}

export function useLectioPlan() {
  const library = useLibrary();
  return useMemo(() => readLectioPlan(library), [library]);
}

/** Chapelets en latin et en français, pas à pas. */
export function useRosaries() {
  const library = useLibrary();
  return useMemo(() => readRosaries(library), [library]);
}

/** Noms français des jours, verset et évangile de quelques-uns. */
export function useDayWords() {
  const library = useLibrary();
  return useMemo(() => readDayWords(library), [library]);
}

/** Français, gestes et notes de la messe ; `null` : elle est en latin. */
export function useMassWords() {
  const library = useLibrary();
  return useMemo(() => readMassWords(library), [library]);
}
