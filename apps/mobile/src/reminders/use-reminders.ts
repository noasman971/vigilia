import { useSyncExternalStore } from 'react';
import { preferences } from '../preferences/store';
import { syncPrayerReminders } from './phone-reminders';
import { createReminderSession } from './reminder-session';
import type { ReminderSettings } from './reminders';

/** Une seule session pour toute l'app. L'effacement et la restauration des données appellent `reloadReminders`. */
const session = createReminderSession(preferences);

export const reloadReminders = (): void => session.reload();

/** Rappels de prière ; `changeReminders` les change. */
export const useReminders = (): ReminderSettings => useSyncExternalStore(session.subscribe, session.get);

/**
 * Change les rappels de prière, puis les confie au téléphone.
 * @returns Faux si rien n'a été gardé : l'écran doit le dire.
 */
export function changeReminders(edit: (settings: ReminderSettings) => ReminderSettings): boolean {
  const isKept = session.change(edit);
  if (isKept) void syncPrayerReminders();
  return isKept;
}
