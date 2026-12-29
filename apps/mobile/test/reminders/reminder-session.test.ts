// Rappels de prière vivants : gardés tout de suite, ou pas du tout.
import { afterEach, expect, test, vi } from 'vitest';
import { createReminderSession } from '../../src/reminders/reminder-session.ts';
import {
  addReminder,
  DEFAULT_REMINDER_SETTINGS,
  type ReminderSettings,
} from '../../src/reminders/reminders.ts';
import { loadReminders } from '../../src/reminders/stored-reminders.ts';
import { createMemoryStore } from '../preferences/memory-store.ts';

const addAngelus = (settings: ReminderSettings) =>
  addReminder(settings, { kind: 'angelus' }, { hour: 12, minute: 0 }) ?? settings;

afterEach(() => vi.restoreAllMocks());

test('un changement se garde et se dit ; sans changement, rien ne s’écrit', () => {
  const { store } = createMemoryStore();
  const session = createReminderSession(store);
  const listener = vi.fn();
  const stop = session.subscribe(listener);
  expect(session.change(addAngelus)).toBe(true);
  expect(session.change((settings) => settings)).toBe(true);
  expect(listener).toHaveBeenCalledTimes(1);
  expect(loadReminders(store).settings).toEqual(session.get());
  stop();
  session.change(() => DEFAULT_REMINDER_SETTINGS);
  expect(listener).toHaveBeenCalledTimes(1);
});

test('le téléphone refuse : rien ne change, et l’appelant le sait', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const { store } = createMemoryStore();
  const session = createReminderSession(store);
  store.set = () => {
    throw new Error('disque plein');
  };
  expect(session.change(addAngelus)).toBe(false);
  expect(session.get()).toEqual(DEFAULT_REMINDER_SETTINGS);
});

test('après un effacement ou une restauration, la session relit le téléphone', () => {
  const { store } = createMemoryStore();
  const session = createReminderSession(store);
  session.change(addAngelus);
  store.remove('reminders.v1');
  session.reload();
  expect(session.get()).toEqual(DEFAULT_REMINDER_SETTINGS);
});
