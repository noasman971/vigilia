import { useMemo } from 'react';
import { useCanonPeople } from '../../dioceses/use-canon-people';
import { useSettings } from '../../preferences/settings-context';
import type { MassPageSettings } from './mass-page';

/** Réglages dont dépendent les blocs de la messe. Les autres ne la font pas refaire. */
export function useMassSettings(): MassPageSettings {
  const { showRubrics, showVerseNumbers, showLowMassPrayers } = useSettings().settings;
  const { popeName, bishopName } = useCanonPeople();
  return useMemo(
    () => ({ showRubrics, showVerseNumbers, showLowMassPrayers, popeName, bishopName }),
    [showRubrics, showVerseNumbers, showLowMassPrayers, popeName, bishopName],
  );
}
