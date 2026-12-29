/** Réglages gardés : lus une fois, écrits à chaque changement. Module pur, le stockage en argument. */
import { forgetLuminousPlace, forgetRosaryPlace } from '../devotions/rosary-place.ts';
import { forgetBookPlaces } from './book-place.ts';
import { forgetHourPosition } from './hour-position.ts';
import { forgetReadingPosition } from './reading-position.ts';
import { DEFAULT_SETTINGS, parseSettings, type AppSettings } from './settings.ts';
import type { PreferencesStore } from './store.ts';
import { readStoredJson, writeStoredJson } from './stored-json.ts';

/** Clé des réglages dans la base des préférences. */
export const SETTINGS_KEY = 'settings.v1';

/** Réglages gardés ; ceux de départ pour tout ce qui manque ou ne convient pas. */
export function loadSettings(store: PreferencesStore): AppSettings {
  return parseSettings(readStoredJson(store, SETTINGS_KEY));
}

export type SettingsSession = {
  getSettings(): AppSettings;
  /** @returns De quoi se désabonner. */
  subscribe(listener: () => void): () => void;
  /**
   * Change des réglages et les écrit tout de suite. Couper « Reprendre » oublie aussi les places gardées ; changer la
   * forme du chapelet, la sienne : les deux formes n'ont pas les mêmes pas ; éteindre les mystères lumineux, une place
   * qui s'y trouve.
   */
  update(patch: Partial<AppSettings>): void;
  /** Relit les réglages gardés, après une restauration. « Reprendre » s'y lit « Non » : les places s'oublient aussi. */
  reload(): void;
  /**
   * Efface tout ce que l'app garde, neuvaines et places comprises, et revient aux réglages de départ. L'écran nomme
   * chaque donnée avant de le faire (`my-data-words.ts`).
   * @throws Si l'effacement échoue : l'app ne doit pas faire croire qu'il a eu lieu.
   */
  clearAll(): void;
};

/** Réglages vivants. Hors de React : deux changements de suite partent chacun du dernier état. */
export function createSettingsSession(store: PreferencesStore): SettingsSession {
  let settings = loadSettings(store);
  const listeners = new Set<() => void>();
  const forgetPlaces = () => {
    forgetReadingPosition(store);
    forgetHourPosition(store);
    forgetRosaryPlace(store);
    forgetBookPlaces(store);
  };
  const publish = (next: AppSettings) => {
    settings = next;
    for (const listener of listeners) listener();
  };
  return {
    getSettings: () => settings,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    update(patch) {
      const next = { ...settings, ...patch };
      writeStoredJson(store, SETTINGS_KEY, next);
      if (settings.resumeReading && !next.resumeReading) forgetPlaces();
      if (settings.rosaryForm !== next.rosaryForm) forgetRosaryPlace(store);
      if (settings.showLuminousMysteries && !next.showLuminousMysteries) forgetLuminousPlace(store);
      publish(next);
    },
    reload() {
      const next = loadSettings(store);
      if (!next.resumeReading) forgetPlaces();
      if (settings.rosaryForm !== next.rosaryForm) forgetRosaryPlace(store);
      if (!next.showLuminousMysteries) forgetLuminousPlace(store);
      publish(next);
    },
    clearAll() {
      store.clear();
      publish(DEFAULT_SETTINGS);
    },
  };
}
