/**
 * Rappels gardés sur le téléphone. Module pur, le stockage en argument.
 *
 * Lecture tolérante : un rappel abîmé est laissé de côté et compté, les autres restent. Une plage silencieuse ou un
 * libellé faux reprend sa valeur de départ. La même lecture sert à la sauvegarde.
 */
import type { PreferencesStore } from '../preferences/store.ts';
import {
  isRecord,
  isStoredId,
  readStoredJson,
  readStoredList,
  writeStoredJson,
} from '../preferences/stored-json.ts';
import {
  DEFAULT_REMINDER_SETTINGS,
  MAX_DAILY_REMINDERS,
  type DailyTarget,
  type QuietHours,
  type Reminder,
  type ReminderSettings,
} from './reminders.ts';
import { parseWallTime } from './wall-time.ts';

/** Clé des rappels dans la base des préférences. */
export const REMINDERS_KEY = 'reminders.v1';

/** Rappels relus, et combien ont été laissés de côté. */
export type StoredReminders = { readonly settings: ReminderSettings; readonly leftAside: number };

function parseDailyTarget(stored: unknown): DailyTarget | null {
  if (!isRecord(stored)) return null;
  const { kind, prayer } = stored;
  if (kind === 'rosary' || kind === 'angelus' || kind === 'mass') return { kind };
  return kind === 'prayer' && isStoredId(prayer) ? { kind, prayer } : null;
}

function parseReminder(stored: unknown): Reminder | null {
  if (!isRecord(stored)) return null;
  const { id, isOn } = stored;
  const target = parseDailyTarget(stored.target);
  const time = parseWallTime(stored.time);
  if (!isStoredId(id) || typeof isOn !== 'boolean' || target === null || time === null) return null;
  return { id, target, time, isOn };
}

function parseQuietHours(stored: unknown): QuietHours | null {
  if (!isRecord(stored)) return null;
  const from = parseWallTime(stored.from);
  const to = parseWallTime(stored.to);
  return from === null || to === null ? null : { from, to };
}

/** Rappels lus depuis un enregistrement de forme inconnue (JSON déjà analysé). */
export function parseReminderSettings(stored: unknown): StoredReminders {
  const source = isRecord(stored) ? stored : {};
  const { kept, leftAside } = readStoredList(source.reminders, parseReminder, MAX_DAILY_REMINDERS);
  return {
    settings: {
      reminders: kept,
      quietHours: parseQuietHours(source.quietHours),
      wording: source.wording === 'named' ? 'named' : DEFAULT_REMINDER_SETTINGS.wording,
    },
    leftAside,
  };
}

/** Rappels gardés ; aucun si rien n'est gardé, ou si l'enregistrement est illisible. */
export function loadReminders(store: PreferencesStore): StoredReminders {
  return parseReminderSettings(readStoredJson(store, REMINDERS_KEY));
}

/** Garde les rappels, tout de suite. */
export function saveReminders(store: PreferencesStore, settings: ReminderSettings): void {
  writeStoredJson(store, REMINDERS_KEY, settings);
}
