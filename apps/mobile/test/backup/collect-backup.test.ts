// Ce qu'une sauvegarde prend sur le téléphone : chaque partie, jamais une place de prière, jamais une partie perdue en silence.
import { expect, test } from 'vitest';
import { formatBackup, readBackup } from '../../src/backup/backup-file.ts';
import { collectBackup } from '../../src/backup/collect-backup.ts';
import { restoreBackup } from '../../src/backup/restore-backup.ts';
import { readNovenas, saveNovenas } from '../../src/devotions/stored-novenas.ts';
import { EMPTY_PERSONAL, PERSONAL_KEY } from '../../src/personal/personal.ts';
import { DEFAULT_SETTINGS } from '../../src/preferences/settings.ts';
import { loadSettings } from '../../src/preferences/stored-settings.ts';
import { DEFAULT_REMINDER_SETTINGS } from '../../src/reminders/reminders.ts';
import { saveReminders } from '../../src/reminders/stored-reminders.ts';
import { BIBLE_NOTES_KEY, EMPTY_NOTES } from '../../src/screens/bible/bible-notes.ts';
import { createMemoryStore } from '../preferences/memory-store.ts';
import { CONTENT } from './backup-content.ts';

const PLACES = {
  'reading-position.v1': JSON.stringify({ blockId: 'introitus-1' }),
  'rosary-place.v1': JSON.stringify({ series: 'sorrowful', step: 17 }),
  'hour-place.v1': JSON.stringify({ hour: 'compline-page' }),
};

function createFullPhone() {
  const { store } = createMemoryStore(PLACES);
  saveReminders(store, CONTENT.reminders);
  saveNovenas(store, CONTENT.novenas);
  store.set(PERSONAL_KEY, JSON.stringify(CONTENT.personal));
  store.set(BIBLE_NOTES_KEY, JSON.stringify(CONTENT.bibleNotes));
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

test('ni la page lue, ni l’heure, ni le grain n’entrent dans le fichier', () => {
  const text = formatBackup(collectBackup(createFullPhone(), CONTENT.settings), '2026-12-25');
  expect(text).not.toMatch(/introitus|blockId|compline-page|sorrowful|step|savedAt|position/);
  // La Bible, elle, garde son dernier chapitre avec ses marques : ce n'est pas une place qui s'efface.
  expect(text.match(/"place"/g)).toHaveLength(1);
});

test('un fichier plus ancien, sans « Moi » ni Bible, ne touche pas à ceux du téléphone', () => {
  const store = createFullPhone();
  restoreBackup({ ...CONTENT, personal: null, bibleNotes: null, novenas: [] }, store.setAll);
  expect(collectBackup(store, loadSettings(store))).toEqual({ ...CONTENT, novenas: [] });
});

test('un téléphone neuf, ou un enregistrement abîmé : parties vides, comme à l’écran', () => {
  const empty = {
    ...{ settings: DEFAULT_SETTINGS, reminders: DEFAULT_REMINDER_SETTINGS, novenas: [] },
    ...{ personal: EMPTY_PERSONAL, bibleNotes: EMPTY_NOTES },
  };
  expect(collectBackup(createMemoryStore().store, DEFAULT_SETTINGS)).toEqual(empty);
  const broken = { [PERSONAL_KEY]: '{"firstName"', [BIBLE_NOTES_KEY]: '[]' };
  const { store } = createMemoryStore({ 'novenas.v1': '[{', 'reminders.v1': '3', ...broken });
  expect(collectBackup(store, DEFAULT_SETTINGS)).toEqual(empty);
});

test('un stockage qui ne répond pas arrête tout : un fichier incomplet passerait pour entier', () => {
  const { store } = createMemoryStore();
  store.get = () => {
    throw new Error('disk I/O error');
  };
  expect(() => collectBackup(store, DEFAULT_SETTINGS)).toThrow('disk I/O error');
});
