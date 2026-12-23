import { createContext, useCallback, useContext, useLayoutEffect, useState, type ReactNode } from 'react';

type Presence = { readonly isPresent: boolean; readonly announce: () => () => void };

const PresenceContext = createContext<Presence | null>(null);

/**
 * Dit à la barre d'onglets qu'une rangée de lecture est montée : téléphone couché, elle lui laisse la moitié de la
 * ligne. Les deux barres vivent dans deux arbres, l'écran et le navigateur d'onglets.
 */
export function ReadingRowPresenceProvider({ children }: { readonly children: ReactNode }) {
  const [rowCount, setRowCount] = useState(0);
  const announce = useCallback(() => {
    setRowCount((count) => count + 1);
    return () => setRowCount((count) => count - 1);
  }, []);
  return (
    <PresenceContext.Provider value={{ isPresent: rowCount > 0, announce }}>
      {children}
    </PresenceContext.Provider>
  );
}

function usePresence(): Presence {
  const presence = useContext(PresenceContext);
  if (presence === null) throw new Error('usePresence : BarsProvider manque au-dessus de ce composant.');
  return presence;
}

/** Vrai si une page a sa rangée de lecture, même derrière un autre onglet. */
export const useHasReadingRow = (): boolean => usePresence().isPresent;

/** À appeler par la rangée de lecture. Avant l'image : les onglets ne la couvrent jamais, même un instant. */
export function useReadingRowPresence(): void {
  const { announce } = usePresence();
  useLayoutEffect(announce, [announce]);
}
