/** Rappels de prière vivants, gardés à chaque changement. Module pur, le stockage en argument. */
import type { PreferencesStore } from '../preferences/store.ts';
import type { ReminderSettings } from './reminders.ts';
import { loadReminders, saveReminders } from './stored-reminders.ts';

export type ReminderSession = {
  get(): ReminderSettings;
  /** @returns De quoi se désabonner. */
  subscribe(listener: () => void): () => void;
  /**
   * @returns Faux si le téléphone a refusé de garder ce choix : rien ne change alors, ni à l'écran ni dans les rappels
   *   confiés. Un rappel que l'app aurait oublié au lancement suivant sonnerait sans pouvoir s'éteindre.
   */
  change(edit: (settings: ReminderSettings) => ReminderSettings): boolean;
  /** Relit l'enregistrement, après un effacement ou une restauration. */
  reload(): void;
};

export function createReminderSession(store: PreferencesStore): ReminderSession {
  let settings = loadReminders(store).settings;
  const listeners = new Set<() => void>();
  const publish = (next: ReminderSettings) => {
    settings = next;
    for (const listener of listeners) listener();
  };
  return {
    get: () => settings,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    change(edit) {
      const next = edit(settings);
      if (next === settings) return true;
      if (!saveReminders(store, next)) return false;
      publish(next);
      return true;
    },
    reload: () => publish(loadReminders(store).settings),
  };
}
