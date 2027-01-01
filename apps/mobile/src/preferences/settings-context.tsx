/** Réglages de l'app pour les écrans, lus dès le premier rendu. */
import {
  createContext,
  useContext,
  useDeferredValue,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { AppSettings } from './settings';
import { preferences } from './store';
import { createSettingsSession, type SettingsSession } from './stored-settings';

type PageSettings = { readonly settings: AppSettings };

type SettingControls = PageSettings & {
  /** Change des réglages et les écrit tout de suite. */
  updateSettings(patch: Partial<AppSettings>): void;
  /** Relit les réglages gardés, après une restauration. */
  reloadSettings(): void;
  /**
   * Efface tout ce que l'app garde : réglages, neuvaines, places dans la messe, l'office et le chapelet.
   * @throws Si l'effacement échoue : l'écran doit le dire.
   */
  clearAll(): void;
};

const SettingControlsContext = createContext<SettingControls | null>(null);
const PageSettingsContext = createContext<PageSettings | null>(null);

/**
 * Les réglages se lisent de deux façons. La commande touchée change tout de suite ; la page, qui a parfois trois cents textes à
 * refaire, suit dans un second dessin, qu'un autre geste peut interrompre.
 */
export function SettingsProvider({ children }: { readonly children: ReactNode }) {
  const [session] = useState<SettingsSession>(() => createSettingsSession(preferences));
  const settings = useSyncExternalStore(session.subscribe, session.getSettings);
  const pageSettings = useDeferredValue(settings);
  const controls = {
    settings,
    updateSettings: session.update,
    reloadSettings: session.reload,
    clearAll: session.clearAll,
  };
  const page = { settings: pageSettings };
  return (
    <SettingControlsContext.Provider value={controls}>
      <PageSettingsContext.Provider value={page}>{children}</PageSettingsContext.Provider>
    </SettingControlsContext.Provider>
  );
}

/** Réglages, pour une page qui les suit. */
export function useSettings(): PageSettings {
  const value = useContext(PageSettingsContext);
  if (value === null) throw new Error('useSettings : SettingsProvider manque au-dessus de ce composant.');
  return value;
}

/** Réglages, et de quoi les changer : pour une commande, qui montre son nouvel état dès la touche. */
export function useSettingControls(): SettingControls {
  const value = useContext(SettingControlsContext);
  if (value === null)
    throw new Error('useSettingControls : SettingsProvider manque au-dessus de ce composant.');
  return value;
}
