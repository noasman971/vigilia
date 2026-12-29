/** Base de contenu pour les écrans : ouverte dès le premier rendu si elle est installée. */
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createContentSession, type ContentSession } from './content-session';
import type { ContentState } from './content-state';
import { createDevicePorts } from './device-ports';

export type { ContentState, OpenContent } from './content-state';

type ContentContextValue = {
  readonly state: ContentState;
  /** « Réessayer » : contrôle la base, la réinstalle si elle est abîmée, et la rouvre. */
  retry(): void;
};

const ContentContext = createContext<ContentContextValue | null>(null);

let deviceSession: ContentSession | null = null;

/** Une seule session, donc une seule base ouverte, même si le composant est remonté. */
function getDeviceSession(): ContentSession {
  deviceSession ??= createContentSession(createDevicePorts());
  return deviceSession;
}

export function ContentProvider({ children }: { readonly children: ReactNode }) {
  const [session] = useState(getDeviceSession);
  const state = useSyncExternalStore(session.subscribe, session.getState);
  useEffect(() => {
    void session.start();
  }, [session]);
  const retry = () => void session.retry();
  return <ContentContext.Provider value={{ state, retry }}>{children}</ContentContext.Provider>;
}

/** État de la base, et de quoi réessayer. */
export function useContentState(): ContentContextValue {
  const value = useContext(ContentContext);
  if (value === null) throw new Error('useContentState : ContentProvider manque au-dessus de ce composant.');
  return value;
}
