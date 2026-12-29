/**
 * Bibliothèque pour les écrans : ouverte dès le premier rendu si elle est installée, sinon installée ensuite.
 * Elle n'arrête jamais le reste de l'app : sans elle, `useLibrary` rend `null`.
 */
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { InstallState } from '../content/content-state';
import { createInstallSession, type InstallSession } from '../content/install-session';
import { createLibraryPorts } from './device-library';
import type { Library, LibraryState } from './library-types';

type LibraryContextValue = {
  readonly state: LibraryState;
  /** « Réessayer » : contrôle la bibliothèque, la réinstalle si elle est abîmée, et la rouvre. */
  retry(): void;
};

const WAITING: LibraryContextValue = {
  state: { status: 'installing', receivedBytes: 0, totalBytes: null },
  retry: () => undefined,
};

const LibraryStateContext = createContext<LibraryContextValue>(WAITING);

/** À part de l'état : la progression ne refait pas le rendu des écrans qui n'attendent que la bibliothèque. */
const OpenLibraryContext = createContext<Library | null>(null);

/** Session d'une app sans bibliothèque : l'échec se dit, et rien ne s'installe. */
function createFailedSession(error: unknown): InstallSession<Library> {
  const detail = error instanceof Error ? error.message : String(error);
  const state = { status: 'failed', reason: 'unreadable', detail } as const;
  const doNothing = () => Promise.resolve();
  return { getState: () => state, subscribe: () => () => undefined, start: doNothing, retry: doNothing };
}

let deviceSession: InstallSession<Library> | null = null;

/** Une seule session, donc une seule bibliothèque ouverte, même si le composant est remonté. */
function getDeviceSession(): InstallSession<Library> {
  if (deviceSession !== null) return deviceSession;
  try {
    deviceSession = createInstallSession(createLibraryPorts());
  } catch (error) {
    deviceSession = createFailedSession(error);
  }
  return deviceSession;
}

const toLibraryState = (state: InstallState<Library>): LibraryState =>
  state.status === 'ready' ? { status: 'ready', library: state.content } : state;

/** Donne un état tout fait : pour les tests d'écran, avec `{ status: 'ready', library }`. */
export function LibraryValueProvider({
  state,
  retry = WAITING.retry,
  children,
}: {
  readonly state: LibraryState;
  readonly retry?: () => void;
  readonly children: ReactNode;
}) {
  const value = useMemo(() => ({ state, retry }), [state, retry]);
  return (
    <LibraryStateContext.Provider value={value}>
      <OpenLibraryContext.Provider value={state.status === 'ready' ? state.library : null}>
        {children}
      </OpenLibraryContext.Provider>
    </LibraryStateContext.Provider>
  );
}

/** À monter une fois la base de contenu prête : l'installation commence après ce premier rendu. */
export function LibraryProvider({ children }: { readonly children: ReactNode }) {
  const [session] = useState(getDeviceSession);
  const installState = useSyncExternalStore(session.subscribe, session.getState);
  const state = useMemo(() => toLibraryState(installState), [installState]);
  const retry = useMemo(() => () => void session.retry(), [session]);
  useEffect(() => {
    void session.start();
  }, [session]);
  return (
    <LibraryValueProvider state={state} retry={retry}>
      {children}
    </LibraryValueProvider>
  );
}

/** État de la bibliothèque, et de quoi réessayer. Sans fournisseur : en attente. */
export function useLibraryState(): LibraryContextValue {
  return useContext(LibraryStateContext);
}

/** Bibliothèque ouverte ; `null` tant qu'elle n'est pas prête, si elle a échoué, ou sans fournisseur. */
export function useLibrary(): Library | null {
  return useContext(OpenLibraryContext);
}
