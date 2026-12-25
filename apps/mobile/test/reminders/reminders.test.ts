// Ajout d'un rappel : clé libre, 24 au plus.
import { expect, test } from 'vitest';
import {
  addReminder,
  DEFAULT_REMINDER_SETTINGS,
  MAX_DAILY_REMINDERS,
  type ReminderSettings,
} from '../../src/reminders/reminders.ts';

const SEVEN = { hour: 7, minute: 0 };

function addMany(count: number): ReminderSettings {
  let settings = DEFAULT_REMINDER_SETTINGS;
  for (let index = 0; index < count; index += 1) {
    const next = addReminder(settings, { kind: 'rosary' }, SEVEN);
    if (next === null) throw new Error(`Refusé au rappel ${index + 1}.`);
    settings = next;
  }
  return settings;
}

test('un rappel ajouté est allumé, à la suite des autres, sans changer les réglages reçus', () => {
  const one = addMany(1);
  const two = addReminder(one, { kind: 'prayer', prayer: 'salve-regina' }, { hour: 21, minute: 30 });
  expect(one.reminders).toHaveLength(1);
  expect(two?.reminders[1]).toEqual({
    id: 'reminder-2',
    target: { kind: 'prayer', prayer: 'salve-regina' },
    time: { hour: 21, minute: 30 },
    isOn: true,
  });
});

test('une clé ôtée peut resservir, jamais une clé prise', () => {
  const settings = addMany(3);
  const withoutSecond = {
    ...settings,
    reminders: settings.reminders.filter(({ id }) => id !== 'reminder-2'),
  };
  const next = addReminder(withoutSecond, { kind: 'mass' }, SEVEN);
  expect(next?.reminders.map(({ id }) => id)).toEqual(['reminder-1', 'reminder-3', 'reminder-2']);
});

test('le vingt-cinquième est refusé, même si les autres sont éteints', () => {
  const full = addMany(MAX_DAILY_REMINDERS);
  expect(new Set(full.reminders.map(({ id }) => id)).size).toBe(24);
  expect(addReminder(full, { kind: 'mass' }, SEVEN)).toBeNull();
  const allOff = { ...full, reminders: full.reminders.map((reminder) => ({ ...reminder, isOn: false })) };
  expect(addReminder(allOff, { kind: 'mass' }, SEVEN)).toBeNull();
});

test('au premier lancement : aucun rappel, et un libellé qui ne nomme pas la prière', () => {
  expect(DEFAULT_REMINDER_SETTINGS).toEqual({ reminders: [], quietHours: null, wording: 'discreet' });
});
