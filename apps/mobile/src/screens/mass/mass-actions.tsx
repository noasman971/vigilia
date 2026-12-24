/** Ce que font les boutons posés dans la page de la messe : les blocs les trouvent ici, sans `props`. */
import { createContext, useContext } from 'react';

export type MassActions = {
  /** Choisit une des messes du jour. */
  chooseMass(massNumber: number): void;
  /** Ouvre la feuille « Source » d'une partie. */
  openSource(partId: string): void;
  /** Déplie ou replie les prières après la messe basse. */
  toggleFold(): void;
  /** Cesse de demander le français. */
  showLatinOnly(): void;
};

const MassActionsContext = createContext<MassActions | null>(null);

export const MassActionsProvider = MassActionsContext.Provider;

export function useMassActions(): MassActions {
  const actions = useContext(MassActionsContext);
  if (actions === null) throw new Error('useMassActions : MassActionsProvider manque au-dessus de ce bloc.');
  return actions;
}
