/** Ce que font les boutons posés dans le texte d'une heure : les blocs les trouvent ici, sans `props`. */
import { createContext, useContext } from 'react';

export type HourActions = {
  /** Ouvre la feuille « Source » d'une partie. */
  openSource(partId: string): void;
  /** Cesse de demander le français. */
  showLatinOnly(): void;
};

const HourActionsContext = createContext<HourActions | null>(null);

export const HourActionsProvider = HourActionsContext.Provider;

export function useHourActions(): HourActions {
  const actions = useContext(HourActionsContext);
  if (actions === null) throw new Error('useHourActions : HourActionsProvider manque au-dessus de ce bloc.');
  return actions;
}
