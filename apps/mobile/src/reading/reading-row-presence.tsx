import { createContext, useCallback, useContext, useLayoutEffect, useState, type ReactNode } from 'react';

/** Onglets dont l'écran est une page de lecture. */
export type ReadingTab = 'mass' | 'office';

type RowCounts = Readonly<Record<ReadingTab, number>>;

type Presence = { readonly counts: RowCounts; readonly announce: (tab: ReadingTab) => () => void };

const PresenceContext = createContext<Presence | null>(null);

/**
 * Dit à la barre d'onglets quelles pages ont leur rangée de lecture : téléphone couché, elle lui laisse la moitié de
 * la ligne. Les deux barres vivent dans deux arbres, l'écran et le navigateur d'onglets.
 */
export function ReadingRowPresenceProvider({ children }: { readonly children: ReactNode }) {
  const [counts, setCounts] = useState<RowCounts>({ mass: 0, office: 0 });
  const announce = useCallback((tab: ReadingTab) => {
    const add = (step: number) => setCounts((previous) => ({ ...previous, [tab]: previous[tab] + step }));
    add(1);
    return () => add(-1);
  }, []);
  return <PresenceContext.Provider value={{ counts, announce }}>{children}</PresenceContext.Provider>;
}

function usePresence(): Presence {
  const presence = useContext(PresenceContext);
  if (presence === null) throw new Error('usePresence : BarsProvider manque au-dessus de ce composant.');
  return presence;
}

/** Vrai si la page de cet onglet a sa rangée de lecture, même derrière un autre onglet. */
export const useHasReadingRow = (tab: ReadingTab): boolean => usePresence().counts[tab] > 0;

/** À appeler par la rangée de lecture. Avant l'image : les onglets ne la couvrent jamais, même un instant. */
export function useReadingRowPresence(tab: ReadingTab): void {
  const { announce } = usePresence();
  useLayoutEffect(() => announce(tab), [announce, tab]);
}
