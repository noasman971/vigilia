// Ce qu'une sauvegarde prend sur le téléphone : chaque partie, jamais une place de prière, jamais une partie perdue en silence.
import { expect, test } from 'vitest';
import { formatBackup, readBackup } from '../../src/backup/backup-file.ts';
import { collectBackup } from '../../src/backup/collect-backup.ts';
import { restoreBackup } from '../../src/backup/restore-backup.ts';
import { omitSecrets } from '../../src/companion/diary-secrets.ts';
import { DIARY_KEY, EMPTY_DIARY } from '../../src/companion/diary.ts';
import { readNovenas, saveNovenas } from '../../src/devotions/stored-novenas.ts';
import { EMPTY_PERSONAL, PERSONAL_KEY } from '../../src/personal/personal.ts';
import { DEFAULT_SETTINGS } from '../../src/preferences/settings.ts';
import { loadSettings } from '../../src/preferences/stored-settings.ts';
import { DEFAULT_REMINDER_SETTINGS } from '../../src/reminders/reminders.ts';
import { saveReminders } from '../../src/reminders/stored-reminders.ts';
import { BIBLE_NOTES_KEY, EMPTY_NOTES } from '../../src/screens/bible/bible-notes.ts';
import { BOOK_NOTES_KEY, EMPTY_BOOK_NOTES } from '../../src/screens/books/book-notes.ts';
import { createMemoryStore } from '../preferences/memory-store.ts';
import { CONFESSION, CONTENT } from './backup-content.ts';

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
  store.set(BOOK_NOTES_KEY, JSON.stringify(CONTENT.bookNotes));
  // Une ancienne copie de l'examen, que le coffre n'a pas encore reprise.
  store.set(DIARY_KEY, JSON.stringify({ ...CONTENT.diary, ...CONFESSION }));
  return store;
}

test('d’un téléphone à l’autre : le même contenu revient, sans l’examen ni le cahier s’ils n’ont pas été donnés', () => {
  const text = formatBackup(collectBackup(createFullPhone(), CONTENT.settings, null), '2026-12-25');
  const reading = readBackup(text, readNovenas);
  expect(reading).toMatchObject({ kind: 'ready', content: CONTENT });
  if (reading.kind !== 'ready') return;
  const { store } = createMemoryStore();
  restoreBackup(reading.content, store);
  expect(collectBackup(store, loadSettings(store), null)).toEqual(CONTENT);
});

test('donnés, l’examen et le cahier entrent tels quels', () => {
  const content = collectBackup(createFullPhone(), CONTENT.settings, CONFESSION);
  expect(content).toEqual({ ...CONTENT, confession: CONFESSION });
});

test('ni la page lue, ni l’heure, ni le grain n’entrent dans le fichier', () => {
  const text = formatBackup(collectBackup(createFullPhone(), CONTENT.settings, null), '2026-12-25');
  expect(text).not.toMatch(/introitus|blockId|compline-page|sorrowful|"step"|savedAt|position/);
  // La Bible garde son dernier chapitre avec ses marques, et la recherche d'une église son lieu.
  expect(text.match(/"place"/g)).toHaveLength(2);
});

test('un fichier plus ancien, sans « Moi », Bible, livres ni lectio, ne touche pas à ceux du téléphone', () => {
  const store = createFullPhone();
  restoreBackup(
    { ...CONTENT, personal: null, bibleNotes: null, bookNotes: null, diary: null, novenas: [] },
    store,
  );
  expect(collectBackup(store, loadSettings(store), null)).toEqual({ ...CONTENT, novenas: [] });
});

test('un téléphone neuf, ou un enregistrement abîmé : parties vides, comme à l’écran', () => {
  const empty = {
    ...{ settings: DEFAULT_SETTINGS, reminders: DEFAULT_REMINDER_SETTINGS, novenas: [] },
    ...{ personal: EMPTY_PERSONAL, bibleNotes: EMPTY_NOTES, bookNotes: EMPTY_BOOK_NOTES },
    ...{ diary: omitSecrets(EMPTY_DIARY), confession: null },
  };
  expect(collectBackup(createMemoryStore().store, DEFAULT_SETTINGS, null)).toEqual(empty);
  const broken = {
    [PERSONAL_KEY]: '{"firstName"',
    [BIBLE_NOTES_KEY]: '[]',
    [BOOK_NOTES_KEY]: '{"marks":3}',
    [DIARY_KEY]: '{"lectio":',
  };
  const { store } = createMemoryStore({ 'novenas.v1': '[{', 'reminders.v1': '3', ...broken });
  expect(collectBackup(store, DEFAULT_SETTINGS, null)).toEqual(empty);
});

test('un stockage qui ne répond pas arrête tout : un fichier incomplet passerait pour entier', () => {
  const { store } = createMemoryStore();
  store.get = () => {
    throw new Error('disk I/O error');
  };
  expect(() => collectBackup(store, DEFAULT_SETTINGS, null)).toThrow('disk I/O error');
});
