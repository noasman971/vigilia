// Ce qu'une sauvegarde prend sur le téléphone : trois parties, jamais une place, jamais une partie perdue en silence.
import { expect, test } from 'vitest';
import { formatBackup, readBackup } from '../../src/backup/backup-file.ts';
import { collectBackup } from '../../src/backup/collect-backup.ts';
import { restoreBackup } from '../../src/backup/restore-backup.ts';
import { readNovenas, saveNovenas } from '../../src/devotions/stored-novenas.ts';
import { DEFAULT_SETTINGS } from '../../src/preferences/settings.ts';
import { loadSettings } from '../../src/preferences/stored-settings.ts';
import { DEFAULT_REMINDER_SETTINGS } from '../../src/reminders/reminders.ts';
import { saveReminders } from '../../src/reminders/stored-reminders.ts';
import { createMemoryStore } from '../preferences/memory-store.ts';
import { CONTENT } from './backup-content.ts';

const PLACES = {
  'reading-position.v1': JSON.stringify({ blockId: 'introitus-1' }),
  'rosary-place.v1': JSON.stringify({ series: 'sorrowful', step: 17 }),
};

function createFullPhone() {
  const { store } = createMemoryStore(PLACES);
  saveReminders(store, CONTENT.reminders);
  saveNovenas(store, CONTENT.novenas);
  return store;
}

test('d’un téléphone à l’autre : le même contenu revient', () => {
  const text = formatBackup(collectBackup(createFullPhone(), CONTENT.settings), '2026-12-25');
  const reading = readBackup(text, readNovenas);
  expect(reading).toMatchObject({ kind: 'ready', content: CONTENT });
  if (reading.kind !== 'ready') return;
  const { store } = createMemoryStore();
  restoreBackup(reading.content, store.setAll);
  expect(collectBackup(store, loadSettings(store))).toEqual(CONTENT);
});

test('ni la page lue, ni le grain n’entrent dans le fichier', () => {
  const text = formatBackup(collectBackup(createFullPhone(), CONTENT.settings), '2026-12-25');
  expect(text).not.toMatch(/introitus|blockId|sorrowful|step|savedAt|place|position/);
});

test('un téléphone neuf, ou un enregistrement abîmé : parties vides, comme à l’écran', () => {
  const empty = { settings: DEFAULT_SETTINGS, reminders: DEFAULT_REMINDER_SETTINGS, novenas: [] };
  expect(collectBackup(createMemoryStore().store, DEFAULT_SETTINGS)).toEqual(empty);
  const { store } = createMemoryStore({ 'novenas.v1': '[{', 'reminders.v1': '3' });
  expect(collectBackup(store, DEFAULT_SETTINGS)).toEqual(empty);
});

test('un stockage qui ne répond pas arrête tout : un fichier incomplet passerait pour entier', () => {
  const { store } = createMemoryStore();
  store.get = () => {
    throw new Error('disk I/O error');
  };
  expect(() => collectBackup(store, DEFAULT_SETTINGS)).toThrow('disk I/O error');
});
