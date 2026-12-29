/** Index de recherche pour les écrans : préparé après le premier affichage, fermé avec la base. */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useContentState } from '../content/content-context';
import { createExpoSearchFolder } from './expo-search-folder';
import { createSearchSession, type SearchSession } from './search-session';

/** L'index attend que le premier écran soit affiché et réponde au doigt. */
const PREPARATION_DELAY_MS = 1500;

const SearchContext = createContext<SearchSession | null>(null);

let deviceSession: SearchSession | null = null;

/** Une seule session, donc un seul index ouvert, même si le composant est remonté. */
function getDeviceSession(): SearchSession {
  deviceSession ??= createSearchSession(createExpoSearchFolder());
  return deviceSession;
}

/** À placer sous `ContentProvider`. */
export function SearchProvider({ children }: { readonly children: ReactNode }) {
  const [session] = useState(getDeviceSession);
  const { state } = useContentState();
  const content = state.status === 'ready' ? state.content : null;
  useEffect(() => {
    if (content === null) return undefined;
    const timer = setTimeout(() => session.open(content.rows), PREPARATION_DELAY_MS);
    return () => {
      clearTimeout(timer);
      session.close();
    };
  }, [session, content]);
  return <SearchContext.Provider value={session}>{children}</SearchContext.Provider>;
}

/** Index en cours, pour `useSearch`. */
export function useSearchSession(): SearchSession {
  const session = useContext(SearchContext);
  if (session === null) throw new Error('useSearch : SearchProvider manque au-dessus de ce composant.');
  return session;
}
