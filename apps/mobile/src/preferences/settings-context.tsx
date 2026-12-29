/** Réglages de l'app pour les écrans, lus dès le premier rendu. */
import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { AppSettings } from './settings';
import { preferences } from './store';
import { createSettingsSession, type SettingsSession } from './stored-settings';

type SettingsContextValue = {
  readonly settings: AppSettings;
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

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { readonly children: ReactNode }) {
  const [session] = useState<SettingsSession>(() => createSettingsSession(preferences));
  const settings = useSyncExternalStore(session.subscribe, session.getSettings);
  const value = {
    settings,
    updateSettings: session.update,
    reloadSettings: session.reload,
    clearAll: session.clearAll,
  };
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

/** Réglages en cours, et de quoi les changer. */
export function useSettings(): SettingsContextValue {
  const value = useContext(SettingsContext);
  if (value === null) throw new Error('useSettings : SettingsProvider manque au-dessus de ce composant.');
  return value;
}
