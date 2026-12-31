// Contenu de sauvegarde pour les tests : chaque partie diffère de celle d'un téléphone neuf.
import type { BackupContent } from '../../src/backup/backup-file.ts';
import { NO_REMINDER } from '../../src/companion/confession-reminder.ts';
import type { DiarySecrets } from '../../src/companion/diary-secrets.ts';
import type { Novena } from '../../src/devotions/novena.ts';
import { DEFAULT_SETTINGS } from '../../src/preferences/settings.ts';

/** Examen, cahier et date, que la personne peut mettre dans le fichier. Phrases neutres. */
export const CONFESSION: DiarySecrets = {
  faults: { 'c1.1': { count: 2 }, 'x.1': { count: 1, text: 'Un point neutre' } },
  lastConfession: '2026-12-20',
  notebook: [
    { id: 'n1', kind: 'Note', date: '26 décembre', text: 'Une phrase neutre.\nEt une autre.', isDone: true },
  ],
};

export const CONTENT: BackupContent<Novena> = {
  settings: {
    ...DEFAULT_SETTINGS,
    theme: 'church',
    prayerSize: 28,
    hand: 'left',
    showRubrics: false,
    popeName: { accusative: 'Leonem', ablative: 'Leone' },
  },
  reminders: {
    reminders: [
      { id: 'reminder-1', target: { kind: 'rosary' }, time: { hour: 20, minute: 30 }, isOn: true },
      {
        id: 'reminder-2',
        target: { kind: 'prayer', prayer: 'te-lucis' },
        time: { hour: 22, minute: 0 },
        isOn: false,
      },
    ],
    quietHours: { from: { hour: 23, minute: 0 }, to: { hour: 6, minute: 0 } },
    wording: 'named',
  },
  novenas: [
    {
      id: 'novena-1',
      feast: { file: 'Sancti/12-08', date: '2026-12-08' },
      firstDay: '2026-11-29',
      prayers: ['salve-regina'],
      reminder: { hour: 21, minute: 0 },
    },
    { id: 'novena-2', feast: null, firstDay: '2027-01-02', prayers: [], reminder: null },
  ],
  personal: {
    firstName: 'Anne',
    portrait: 'f-joseph',
    favourites: [
      { kind: 'prayer', id: 'salve-regina' },
      { kind: 'hour', id: 'compline' },
    ],
    intentions: [
      { id: 'intention-2', text: 'Pour la paix', isGranted: false },
      { id: 'intention-1', text: 'Pour un ami', isGranted: true },
    ],
    prayedDays: ['2026-12-24', '2026-12-25'],
  },
  bibleNotes: {
    bible: 'essai',
    second: 'latin',
    layout: 'lines',
    place: { bible: 'essai', book: 'genese', chapter: 3 },
    marks: [
      {
        ...{ id: 'n-1', kind: 'note', bible: 'essai', book: 'genese', chapter: 1, at: 3 },
        ...{ verses: [1, 2], text: 'Une note.\nSur deux lignes.' },
      },
      {
        id: 'h-1',
        kind: 'highlight',
        bible: 'essai',
        book: 'genese',
        chapter: 1,
        at: 2,
        verse: 1,
        color: 'gold',
      },
      { id: 'b-1', kind: 'bookmark', bible: 'latin', book: 'psaumes', chapter: 50, at: 1 },
    ],
  },
  bookNotes: {
    marks: [
      {
        ...{ id: 'n-2', kind: 'note', book: 'bateau', chapter: '1.1', edition: 'e1', at: 6 },
        ...{ spans: [{ line: 0, start: 3, end: 24 }], text: 'Une note de lecture.' },
      },
      {
        ...{ id: 'h-2', kind: 'highlight', book: 'bateau', chapter: '1.2', edition: 'e2', at: 5 },
        ...{ line: 1, start: 0, end: 11, color: 'rose' },
      },
      { id: 'b-2', kind: 'bookmark', book: 'bateau', chapter: '2.0', edition: 'e3', at: 4 },
    ],
  },
  diary: {
    lectio: {
      ...{ day: 3, read: { 1: '2026-12-20', 2: '2026-12-21' }, kept: { 3: ['essai|1|2'] } },
      ...{ notes: { 3: 'Une note neutre.' }, steps: { 3: 2 }, silence: 10 },
    },
    commentator: 'tours',
    isCardDark: true,
    place: { name: 'Lieu', lat: 48.5, lon: 2.25 },
    onlyTraditional: true,
    reminder: { ...NO_REMINDER, isOn: true, rhythm: 'week', since: '2026-12-26' },
  },
  confession: null,
};
