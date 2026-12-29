import { useMemo } from 'react';
import { useLibrary } from '../library/library-context';
import { useToday } from '../liturgy/use-today';
import { useSettings } from '../preferences/settings-context';
import { resolveCanonPeople, type CanonPeople } from './canon-people';
import { readDioceses } from './diocese-library';

/** Le pape et l'évêque que nomment les textes. Garde son identité tant qu'aucun nom ne change. */
export function useCanonPeople(): CanonPeople {
  const { popeName, bishopName, dioceseId } = useSettings().settings;
  const library = useLibrary();
  const today = useToday();
  return useMemo(
    () => resolveCanonPeople({ popeName, bishopName, dioceseId }, readDioceses(library), today),
    [popeName, bishopName, dioceseId, library, today],
  );
}
