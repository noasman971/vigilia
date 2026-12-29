// Rappels gardés : aller et retour, lecture d'un enregistrement abîmé.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  DEFAULT_REMINDER_SETTINGS,
  MAX_DAILY_REMINDERS,
  type ReminderSettings,
} from '../../src/reminders/reminders.ts';
import {
  loadReminders,
  parseReminderSettings,
  REMINDERS_KEY,
  saveReminders,
} from '../../src/reminders/stored-reminders.ts';
import { createMemoryStore } from '../preferences/memory-store.ts';

const SEVEN = { hour: 7, minute: 0 };
const ROSARY = { id: 'r1', target: { kind: 'rosary' }, time: SEVEN, isOn: true } as const;
const SETTINGS: ReminderSettings = {
  reminders: [
    ROSARY,
    { id: 'r2', target: { kind: 'angelus' }, time: { hour: 12, minute: 0 }, isOn: false },
    { id: 'r3', target: { kind: 'mass' }, time: { hour: 9, minute: 5 }, isOn: true },
    { id: 'r4', target: { kind: 'prayer', prayer: 'salve-regina' }, time: SEVEN, isOn: true },
  ],
  quietHours: { from: { hour: 22, minute: 0 }, to: { hour: 6, minute: 30 } },
  wording: 'named',
};

const warn = vi.spyOn(console, 'warn');
beforeEach(() => void warn.mockReset().mockImplementation(() => undefined));
afterEach(() => vi.clearAllMocks());

describe('loadReminders', () => {
  test('rend ce qui a été gardé', () => {
    const { store } = createMemoryStore();
    saveReminders(store, SETTINGS);
    expect(loadReminders(store)).toEqual({ settings: SETTINGS, leftAside: 0 });
  });

  test('rien de gardé : aucun rappel, sans avertissement', () => {
    expect(loadReminders(createMemoryStore().store)).toEqual({
      settings: DEFAULT_REMINDER_SETTINGS,
      leftAside: 0,
    });
    expect(warn).not.toHaveBeenCalled();
  });

  test('un JSON coupé ou un stockage en panne n’arrête pas l’app, et le journal ne nomme aucune prière', () => {
    const cut = JSON.stringify(SETTINGS).slice(0, -20);
    expect(loadReminders(createMemoryStore({ [REMINDERS_KEY]: cut }).store).settings.reminders).toEqual([]);
    const { store } = createMemoryStore();
    store.set = () => {
      throw new Error('database or disk is full');
    };
    expect(() => saveReminders(store, SETTINGS)).not.toThrow();
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls.map(([sentence]) => String(sentence)).join()).not.toMatch(/rosary|angelus|salve/);
  });
});

describe('parseReminderSettings', () => {
  test.each([
    ['clé absente', { id: undefined }],
    ['clé vide', { id: '' }],
    ['clé trop longue', { id: 'a'.repeat(65) }],
    ['clé avec un signe imprévu', { id: 'daily:r1' }],
    ['destination inconnue', { target: { kind: 'office', hour: 'lauds' } }],
    ['destination absente', { target: null }],
    ['prière sans clé', { target: { kind: 'prayer' } }],
    ['prière à clé vide', { target: { kind: 'prayer', prayer: '' } }],
    ['prière à clé trop longue', { target: { kind: 'prayer', prayer: 'a'.repeat(65) } }],
    ['prière dont la clé mènerait ailleurs', { target: { kind: 'prayer', prayer: '../messe?x=1' } }],
    ['neuvaine : elle a ses propres rappels', { target: { kind: 'novena', novena: 'n1' } }],
    ['heure impossible', { time: { hour: 25, minute: 0 } }],
    ['état faux', { isOn: 'oui' }],
  ])('%s : ce rappel est laissé de côté et compté, l’autre reste', (_, patch) => {
    const other = { ...ROSARY, id: 'other' };
    const { settings, leftAside } = parseReminderSettings({ reminders: [{ ...ROSARY, ...patch }, other] });
    expect(settings.reminders).toEqual([other]);
    expect(leftAside).toBe(1);
  });

  test('une prière que le catalogue ne connaît pas est gardée : elle ouvrira la liste', () => {
    const unknown = { ...ROSARY, target: { kind: 'prayer', prayer: 'future-prayer' } };
    expect(parseReminderSettings({ reminders: [unknown] })).toMatchObject({
      settings: { reminders: [unknown] },
      leftAside: 0,
    });
  });

  test('une clé répétée ne compte qu’une fois : le premier rappel reste', () => {
    const second = { ...ROSARY, isOn: false };
    const { settings, leftAside } = parseReminderSettings({ reminders: [ROSARY, second] });
    expect(settings.reminders).toEqual([ROSARY]);
    expect(leftAside).toBe(1);
  });

  test('au-delà de 24, le reste est laissé de côté', () => {
    const many = Array.from({ length: 30 }, (_, index) => ({ ...ROSARY, id: `r${index}` }));
    const { settings, leftAside } = parseReminderSettings({ reminders: many });
    expect(settings.reminders).toEqual(many.slice(0, MAX_DAILY_REMINDERS));
    expect(leftAside).toBe(6);
  });

  test('un champ de plus est ignoré, et ne reste pas', () => {
    expect(parseReminderSettings({ reminders: [{ ...ROSARY, count: 12 }], streak: 3 })).toEqual({
      settings: { ...DEFAULT_REMINDER_SETTINGS, reminders: [ROSARY] },
      leftAside: 0,
    });
  });

  test('plage ou libellé faux : valeurs de départ, les rappels restent', () => {
    const half = { from: SEVEN };
    for (const quietHours of [half, { from: SEVEN, to: { hour: 7 } }, 'nuit', [SEVEN, SEVEN]]) {
      const { settings } = parseReminderSettings({ reminders: [ROSARY], quietHours, wording: 'loud' });
      expect(settings).toEqual({ ...DEFAULT_REMINDER_SETTINGS, reminders: [ROSARY] });
    }
  });

  test('ce qui n’est pas un objet donne les valeurs de départ ; une liste fausse compte pour un', () => {
    for (const stored of [null, undefined, 'x', 3, [ROSARY]]) {
      expect(parseReminderSettings(stored)).toEqual({ settings: DEFAULT_REMINDER_SETTINGS, leftAside: 0 });
    }
    expect(parseReminderSettings({ reminders: { 0: ROSARY } }).leftAside).toBe(1);
  });
});
