/**
 * Bibliothèque et livres à lire pour les écrans : ouverts dès le premier rendu s'ils sont installés, sinon installés ensuite.
 * Aucune des deux bases n'arrête l'autre, ni le reste de l'app : sans elle, `useLibrary` ou `useBookLibrary` rend `null`.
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
import type { Library, LibraryState, TextBase } from './library-types';

type LibraryContextValue = {
  readonly state: LibraryState;
  /** « Réessayer » : contrôle la base, la réinstalle si elle est abîmée, et la rouvre. */
  retry(): void;
};

const WAITING: LibraryContextValue = {
  state: { status: 'installing', receivedBytes: 0, totalBytes: null },
  retry: () => undefined,
};

/** État et base ouverte à part : la progression ne refait pas le rendu des écrans qui n'attendent que les textes. */
const createBaseContexts = () => ({
  state: createContext<LibraryContextValue>(WAITING),
  open: createContext<Library | null>(null),
});
const CONTEXTS = { library: createBaseContexts(), books: createBaseContexts() };

/** Session d'une app construite sans cette base : l'échec se dit, et rien ne s'installe. */
function createFailedSession(error: unknown): InstallSession<Library> {
  const detail = error instanceof Error ? error.message : String(error);
  const state = { status: 'failed', reason: 'unreadable', detail } as const;
  const doNothing = () => Promise.resolve();
  return { getState: () => state, subscribe: () => () => undefined, start: doNothing, retry: doNothing };
}

const deviceSessions = new Map<TextBase, InstallSession<Library>>();

function createDeviceSession(base: TextBase): InstallSession<Library> {
  try {
    return createInstallSession(createLibraryPorts(base));
  } catch (error) {
    return createFailedSession(error);
  }
}

/** Une seule session par base, donc une seule connexion, même si le composant est remonté. */
function getDeviceSession(base: TextBase): InstallSession<Library> {
  const session = deviceSessions.get(base) ?? createDeviceSession(base);
  deviceSessions.set(base, session);
  return session;
}

const toLibraryState = (state: InstallState<Library>): LibraryState =>
  state.status === 'ready' ? { status: 'ready', library: state.content } : state;

/** Donne un état tout fait : pour les tests d'écran, avec `{ status: 'ready', library }`. */
export function LibraryValueProvider({
  base = 'library',
  state,
  retry = WAITING.retry,
  children,
}: {
  readonly base?: TextBase;
  readonly state: LibraryState;
  readonly retry?: () => void;
  readonly children: ReactNode;
}) {
  const value = useMemo(() => ({ state, retry }), [state, retry]);
  const { state: StateContext, open: OpenContext } = CONTEXTS[base];
  return (
    <StateContext.Provider value={value}>
      <OpenContext.Provider value={state.status === 'ready' ? state.library : null}>
        {children}
      </OpenContext.Provider>
    </StateContext.Provider>
  );
}

type InstalledBaseProps = { readonly base: TextBase; readonly children: ReactNode };

function InstalledBase({ base, children }: InstalledBaseProps) {
  const [session] = useState(() => getDeviceSession(base));
  const installState = useSyncExternalStore(session.subscribe, session.getState);
  const state = useMemo(() => toLibraryState(installState), [installState]);
  const retry = useMemo(() => () => void session.retry(), [session]);
  useEffect(() => {
    void session.start();
  }, [session]);
  return (
    <LibraryValueProvider base={base} state={state} retry={retry}>
      {children}
    </LibraryValueProvider>
  );
}

/** À monter une fois la base de contenu prête : l'installation commence après ce premier rendu. */
export function LibraryProvider({ children }: { readonly children: ReactNode }) {
  return (
    <InstalledBase base="library">
      <InstalledBase base="books">{children}</InstalledBase>
    </InstalledBase>
  );
}

/** État de la bibliothèque, et de quoi réessayer. Sans fournisseur : en attente. */
export function useLibraryState(): LibraryContextValue {
  return useContext(CONTEXTS.library.state);
}

/** Bibliothèque ouverte ; `null` tant qu'elle n'est pas prête, si elle a échoué, ou sans fournisseur. */
export function useLibrary(): Library | null {
  return useContext(CONTEXTS.library.open);
}

/** État de la base des livres à lire, et de quoi réessayer. */
export function useBookLibraryState(): LibraryContextValue {
  return useContext(CONTEXTS.books.state);
}

/** Livres à lire ; `null` dans les mêmes cas. « books », « book/… » et leurs « sources » sont là, jamais dans la bibliothèque. */
export function useBookLibrary(): Library | null {
  return useContext(CONTEXTS.books.open);
}
