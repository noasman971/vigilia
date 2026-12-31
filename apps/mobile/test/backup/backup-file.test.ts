// Fichier de sauvegarde : aller et retour, examen et cahier à la demande, fichier vide, coupé, abîmé, d'une version future, trop grand.
import { describe, expect, test } from 'vitest';
import {
  BACKUP_VERSION,
  formatBackup,
  isBackupTooLarge,
  MAX_BACKUP_BYTES,
  nameBackupFile,
  readBackup,
  type BackupContent,
} from '../../src/backup/backup-file.ts';
import { omitSecrets } from '../../src/companion/diary-secrets.ts';
import { EMPTY_DIARY, MAX_NOTE as MAX_NOTEBOOK_NOTE, MAX_NOTES } from '../../src/companion/diary.ts';
import type { Novena } from '../../src/devotions/novena.ts';
import { readNovenas } from '../../src/devotions/stored-novenas.ts';
import { EMPTY_PERSONAL, MAX_INTENTION } from '../../src/personal/personal.ts';
import {
  DEFAULT_SETTINGS,
  MAX_NAME_LENGTH,
  parseSettings,
  REIGNING_POPE,
} from '../../src/preferences/settings.ts';
import { DEFAULT_REMINDER_SETTINGS } from '../../src/reminders/reminders.ts';
import { EMPTY_NOTES, MAX_MARKS, MAX_NOTE } from '../../src/screens/bible/bible-notes.ts';
import { EMPTY_BOOK_NOTES } from '../../src/screens/books/book-notes.ts';
import { CONFESSION, CONTENT } from './backup-content.ts';

const EMPTY: BackupContent<Novena> = {
  settings: DEFAULT_SETTINGS,
  reminders: DEFAULT_REMINDER_SETTINGS,
  novenas: [],
  personal: EMPTY_PERSONAL,
  bibleNotes: EMPTY_NOTES,
  bookNotes: EMPTY_BOOK_NOTES,
  diary: omitSecrets(EMPTY_DIARY),
  confession: null,
};
const NOTHING_LEFT_ASIDE = {
  ...{ reminders: 0, novenas: 0, names: 0 },
  ...{ favourites: 0, intentions: 0, prayedDays: 0, marks: 0 },
  ...{ bookMarks: 0, lectio: 0, faults: 0, notes: 0 },
};
const TEXT = formatBackup(CONTENT, '2026-12-25');

const read = (text: string) => readBackup(text, readNovenas);
const refused = (reason: string) => ({ kind: 'refused', reason });

/** Fichier juste, dont on remplace des champs. */
const change = (patch: object) => read(JSON.stringify({ ...JSON.parse(TEXT), ...patch }));
/** Fichier juste, dont on remplace des parties. */
const changeData = (patch: object) => change({ data: { ...JSON.parse(TEXT).data, ...patch } });

describe('formatBackup', () => {
  test('aller et retour identiques', () => {
    const ready = { kind: 'ready', createdOn: '2026-12-25', leftAside: NOTHING_LEFT_ASIDE };
    expect(read(TEXT)).toEqual({ ...ready, content: CONTENT });
    expect(read(formatBackup(EMPTY, '2026-12-25'))).toEqual({ ...ready, content: EMPTY });
  });

  test('le fichier dit son format, sa version, son jour, ce qu’il laisse dehors, et rien d’autre', () => {
    expect(JSON.parse(TEXT)).toEqual({
      format: 'vigilia-sauvegarde',
      version: 1,
      createdOn: '2026-12-25',
      excluded: ['confession'],
      data: {
        settings: CONTENT.settings,
        reminders: CONTENT.reminders,
        novenas: CONTENT.novenas,
        personal: CONTENT.personal,
        bibleNotes: CONTENT.bibleNotes,
        bookNotes: CONTENT.bookNotes,
        diary: CONTENT.diary,
      },
    });
    expect(nameBackupFile('2026-12-25')).toBe('vigilia-sauvegarde-2026-12-25.json');
  });

  test('l’examen et le cahier n’y entrent que si la personne les donne ; le fichier cesse alors de les dire dehors', () => {
    expect(TEXT).not.toMatch(/faults|notebook|lastConfession|neutre\.\\n/);
    const text = formatBackup({ ...CONTENT, confession: CONFESSION }, '2026-12-28');
    expect(JSON.parse(text)).toMatchObject({ version: 1, excluded: [], data: { confession: CONFESSION } });
    expect(read(text)).toMatchObject({
      content: { ...CONTENT, confession: CONFESSION },
      leftAside: NOTHING_LEFT_ASIDE,
    });
  });

  test('un champ étranger mêlé aux réglages, comme une place de lecture, n’entre pas dans le fichier', () => {
    const settings = { ...DEFAULT_SETTINGS, blockId: 'introitus-2', savedAt: 1 };
    expect(formatBackup({ ...EMPTY, settings }, '2026-12-25')).not.toMatch(/blockId|savedAt/);
  });

  test('les noms accentués reviennent tels quels', () => {
    const popeName = { accusative: 'Leónem', ablative: 'Leóne' };
    const text = formatBackup({ ...EMPTY, settings: { ...DEFAULT_SETTINGS, popeName } }, '2026-12-25');
    expect(read(new TextDecoder().decode(new TextEncoder().encode(text)))).toMatchObject({
      content: { settings: { popeName } },
    });
  });
});

describe('readBackup : fichiers refusés', () => {
  test.each([
    ['vide', ''],
    ['de blancs', ' \n'],
    ['de texte', 'Vigilia'],
    ['JSON nul', 'null'],
    ['en liste', '[]'],
    ['en objet vide', '{}'],
    ['fait de crochets sans fin', '['.repeat(500_000)],
  ])('fichier %s', (_, text) => {
    expect(read(text)).toEqual(refused('not-a-backup'));
  });

  test('coupé, à n’importe quel endroit', () => {
    const end = TEXT.trimEnd().length;
    for (let length = 0; length < end; length += 1) {
      expect(read(TEXT.slice(0, length))).toEqual(refused('not-a-backup'));
    }
    expect(read(TEXT.slice(0, end)).kind).toBe('ready');
  });

  test.each([
    ['autre format', { format: 'autre-app' }],
    ['format absent', { format: undefined }],
    ['version en texte', { version: '1' }],
    ['version absente', { version: undefined }],
    ['version nulle', { version: 0 }],
    ['version à virgule', { version: 1.5 }],
    ['données absentes', { data: undefined }],
    ['données en liste', { data: [] }],
  ])('%s', (_, patch) => {
    expect(change(patch)).toEqual(refused('not-a-backup'));
  });

  test.each(['settings', 'reminders', 'novenas'])('partie « %s » absente ou fausse', (part) => {
    for (const value of [undefined, null, 'x', 3]) {
      expect(changeData({ [part]: value })).toEqual(refused('not-a-backup'));
    }
  });

  test('liste des rappels absente ou fausse : l’accepter effacerait ceux du téléphone', () => {
    for (const reminders of [undefined, null, 'x', 3, {}]) {
      expect(changeData({ reminders: { ...CONTENT.reminders, reminders } })).toEqual(refused('not-a-backup'));
    }
  });

  test('« Moi » ou la Bible abîmés, ou sans leurs listes : les accepter viderait ceux du téléphone', () => {
    const lists = [
      ['personal', 'favourites'],
      ['personal', 'intentions'],
      ['personal', 'prayedDays'],
      ['bibleNotes', 'marks'],
      ['bookNotes', 'marks'],
    ] as const;
    for (const [part, list] of lists) {
      for (const value of [null, 'x', 3, []]) {
        expect(changeData({ [part]: value }), part).toEqual(refused('not-a-backup'));
      }
      for (const value of [undefined, null, 'x', {}]) {
        expect(changeData({ [part]: { ...CONTENT[part], [list]: value } }), list).toEqual(
          refused('not-a-backup'),
        );
      }
    }
  });

  test('lectio, examen ou cahier abîmés : les accepter viderait ceux du téléphone', () => {
    for (const value of [null, 'x', 3, []]) {
      expect(changeData({ diary: value })).toEqual(refused('not-a-backup'));
      expect(changeData({ confession: value })).toEqual(refused('not-a-backup'));
      expect(changeData({ diary: { ...CONTENT.diary, lectio: value } })).toEqual(refused('not-a-backup'));
      expect(changeData({ confession: { ...CONFESSION, faults: value } })).toEqual(refused('not-a-backup'));
    }
    for (const notebook of [undefined, null, 'x', {}]) {
      expect(changeData({ confession: { ...CONFESSION, notebook } })).toEqual(refused('not-a-backup'));
    }
  });

  test('version future, même si ses données ont une forme inconnue', () => {
    expect(change({ version: BACKUP_VERSION + 1 })).toEqual(refused('newer-version'));
    expect(change({ version: 99, data: 'chiffré' })).toEqual(refused('newer-version'));
    expect(change({ version: 99, format: 'autre-app' })).toEqual(refused('not-a-backup'));
  });

  test('trop grand : refusé avant lecture d’après sa taille, ou après si elle n’était pas connue', () => {
    expect(isBackupTooLarge(MAX_BACKUP_BYTES)).toBe(false);
    expect(isBackupTooLarge(MAX_BACKUP_BYTES + 1)).toBe(true);
    expect(isBackupTooLarge(null)).toBe(false);
    expect(read(TEXT.padEnd(MAX_BACKUP_BYTES)).kind).toBe('ready');
    expect(read(TEXT.padEnd(MAX_BACKUP_BYTES + 1))).toEqual(refused('too-large'));
  });

  test('la plus grosse sauvegarde possible se relit : elle tient sous la borne', () => {
    const reminders = Array.from({ length: 24 }, (_, index) => ({
      id: `${index}`.padStart(64, 'r'),
      target: { kind: 'prayer', prayer: 'p'.repeat(64) } as const,
      time: { hour: 23, minute: 59 },
      isOn: false,
    }));
    const place = { bible: 'b'.repeat(20), book: 'l'.repeat(20), chapter: 150 };
    const marks = Array.from({ length: MAX_MARKS }, (_, index) => ({
      ...{ ...place, id: `${index}`.padStart(64, 'm'), kind: 'note' as const, at: Number.MAX_SAFE_INTEGER },
      ...{ verses: [100, 101, 102], text: 'é'.repeat(MAX_NOTE) },
    }));
    const bookMarks = Array.from({ length: MAX_MARKS }, (_, index) => ({
      ...{ id: `${index}`.padStart(64, 'm'), kind: 'note' as const, at: Number.MAX_SAFE_INTEGER },
      ...{ book: 'l'.repeat(40), chapter: '22.30', edition: 'e'.repeat(11), text: 'é'.repeat(MAX_NOTE) },
      spans: Array.from({ length: 4 }, (_span, line) => ({ line, start: 10_000, end: 20_000 })),
    }));
    const intentions = Array.from({ length: 200 }, (_, index) => ({
      ...{ id: `${index}`.padStart(64, 'i'), text: 'é'.repeat(MAX_INTENTION), isGranted: false },
    }));
    const text2000 = 'é'.repeat(MAX_NOTEBOOK_NOTE);
    const notebook = Array.from({ length: MAX_NOTES }, (_, index) => ({
      ...{ id: `${index}`, kind: 'Note', date: '26 décembre', text: text2000, isDone: false },
    }));
    const lectioNotes = Object.fromEntries(Array.from({ length: 260 }, (_, day) => [day + 1, text2000]));
    const content: BackupContent<Novena> = {
      ...CONTENT,
      diary: { ...CONTENT.diary!, lectio: { ...CONTENT.diary!.lectio, notes: lectioNotes } },
      confession: { ...CONFESSION, notebook },
      reminders: { ...CONTENT.reminders, reminders },
      personal: { ...EMPTY_PERSONAL, intentions },
      bibleNotes: { ...EMPTY_NOTES, marks },
      bookNotes: { marks: bookMarks },
    };
    const text = formatBackup(content, '2026-12-25');
    const byteCount = new TextEncoder().encode(text).length;
    // Plus que la borne d'avant les notes de la Bible (1 Mo) : l'app aurait refusé son propre fichier.
    expect(byteCount).toBeGreaterThan(20_000_000);
    expect(isBackupTooLarge(byteCount)).toBe(false);
    expect(read(text)).toMatchObject({ kind: 'ready', content, leftAside: NOTHING_LEFT_ASIDE });
  });
});

describe('readBackup : fichiers acceptés avec des restes', () => {
  test('un fichier d’avant « Moi », la Bible, les livres et la lectio se lit, et dit qu’il ne les a pas', () => {
    const { settings, reminders, novenas } = JSON.parse(TEXT).data;
    expect(change({ data: { settings, reminders, novenas } })).toEqual({
      ...{ kind: 'ready', createdOn: '2026-12-25', leftAside: NOTHING_LEFT_ASIDE },
      content: { ...CONTENT, personal: null, bibleNotes: null, bookNotes: null, diary: null },
    });
  });

  test('un fichier d’hier, sans les livres, se lit entier et le dit', () => {
    const { bookNotes: _, ...data } = JSON.parse(TEXT).data;
    expect(change({ data })).toEqual({
      ...{ kind: 'ready', createdOn: '2026-12-25', leftAside: NOTHING_LEFT_ASIDE },
      content: { ...CONTENT, bookNotes: null },
    });
  });

  test('une marque d’ordre des octets en tête ne gêne pas', () => {
    expect(read(`${String.fromCharCode(0xfeff)}${TEXT}`)).toEqual(read(TEXT));
  });

  test('un champ inconnu est ignoré, à tous les étages', () => {
    const { data } = JSON.parse(TEXT);
    const settings = { ...data.settings, unknown: 1 };
    const patch = { extra: true, data: { ...data, settings, notes: ['privé'] } };
    expect(change(patch)).toEqual(read(TEXT));
  });

  test('un réglage faux reprend sa valeur de départ, les autres restent', () => {
    expect(changeData({ settings: { ...CONTENT.settings, theme: 'rose', prayerSize: 21 } })).toMatchObject({
      content: {
        settings: {
          ...CONTENT.settings,
          theme: DEFAULT_SETTINGS.theme,
          prayerSize: DEFAULT_SETTINGS.prayerSize,
        },
      },
      leftAside: NOTHING_LEFT_ASIDE,
    });
  });

  test('rappels et neuvaines de forme inconnue : laissés de côté et comptés', () => {
    const [first, ...others] = CONTENT.reminders.reminders;
    const reminders = {
      ...CONTENT.reminders,
      reminders: [{ ...first, target: { kind: 'office' } }, 3, ...others],
    };
    const reading = changeData({ reminders, novenas: [{ firstDay: '2026-11-29' }, ...CONTENT.novenas] });
    expect(reading).toMatchObject({
      content: { reminders: { reminders: others }, novenas: CONTENT.novenas },
      leftAside: { reminders: 2, novenas: 1, names: 0 },
    });
  });

  test('favoris, intentions, jours et marques illisibles : laissés de côté et comptés', () => {
    const { personal, bibleNotes, bookNotes } = CONTENT;
    const reading = changeData({
      personal: {
        ...personal,
        portrait: 'image-inconnue',
        favourites: [...personal!.favourites, { kind: 'autre', id: 'x' }],
        intentions: [{ id: 'intention-3', text: '' }, ...personal!.intentions, 3],
        prayedDays: [...personal!.prayedDays, 'hier'],
      },
      bibleNotes: { ...bibleNotes, marks: [{ ...bibleNotes!.marks[0], verses: [] }, ...bibleNotes!.marks] },
      bookNotes: { marks: [...bookNotes!.marks, { ...bookNotes!.marks[1], id: 'h-3', end: 0 }, 3] },
    });
    expect(reading).toMatchObject({
      content: { personal: { ...personal, portrait: EMPTY_PERSONAL.portrait }, bibleNotes, bookNotes },
      leftAside: {
        ...NOTHING_LEFT_ASIDE,
        favourites: 1,
        intentions: 2,
        prayedDays: 1,
        marks: 1,
        bookMarks: 2,
      },
    });
  });

  test('jours de lectio, points et notes illisibles : laissés de côté et comptés', () => {
    const { diary } = CONTENT;
    const lectio = { ...diary!.lectio, read: { ...diary!.lectio.read, 4: 12 }, notes: { 5: null, 6: [] } };
    const reading = changeData({
      diary: { ...diary, lectio },
      confession: {
        ...CONFESSION,
        faults: { ...CONFESSION.faults, 'c2.1': { count: 0 }, 'c2.2': 'oui' },
        notebook: [...CONFESSION.notebook, { id: 'n2' }],
      },
    });
    expect(reading).toMatchObject({
      content: { diary: { ...diary, lectio: { ...diary!.lectio, notes: {} } }, confession: CONFESSION },
      leftAside: { ...NOTHING_LEFT_ASIDE, lectio: 3, faults: 2, notes: 1 },
    });
  });

  test('un nom aussi long que la saisie le permet revient ; plus long, ou sur deux lignes, il est laissé', () => {
    const longest = { accusative: 'N'.repeat(MAX_NAME_LENGTH), ablative: 'n'.repeat(MAX_NAME_LENGTH) };
    const none = { accusative: '', ablative: '' };
    const withNames = (popeName: object, bishopName: object) =>
      changeData({ settings: { ...CONTENT.settings, popeName, bishopName } });
    expect(withNames(longest, longest)).toMatchObject({
      content: { settings: { popeName: longest, bishopName: longest } },
      leftAside: { names: 0 },
    });
    const tooLong = { ...longest, ablative: `${longest.ablative}n` };
    const twoLines = { accusative: 'Leonem\nLeonem', ablative: 'Leone' };
    expect(withNames(tooLong, longest)).toMatchObject({
      content: { settings: { popeName: REIGNING_POPE.latin, bishopName: longest } },
      leftAside: { names: 1 },
    });
    expect(withNames(tooLong, twoLines)).toMatchObject({
      content: { settings: { popeName: REIGNING_POPE.latin, bishopName: none } },
      leftAside: { names: 2 },
    });
  });

  test('un nom que la saisie aurait nettoyé est laissé : fait de blancs, il ôterait « N. » du canon', () => {
    const good = { accusative: 'Leonem', ablative: 'Leone' };
    const nonBreakingSpace = String.fromCharCode(0xa0);
    for (const form of [' ', nonBreakingSpace, '\t', ' Leone', 'Leone ', 'Ioanne  Paulo']) {
      for (const popeName of [
        { ...good, accusative: form },
        { ...good, ablative: form },
      ]) {
        expect(changeData({ settings: { ...CONTENT.settings, popeName, bishopName: good } })).toMatchObject({
          content: { settings: { popeName: REIGNING_POPE.latin, bishopName: good } },
          leftAside: { names: 1 },
        });
      }
    }
  });

  test('une sauvegarde faite sans nom de pape nomme le pape régnant ; l’évêque reste sans nom', () => {
    const none = { accusative: '', ablative: '' };
    expect(changeData({ settings: { ...CONTENT.settings, popeName: none, bishopName: none } })).toMatchObject(
      {
        content: { settings: { popeName: REIGNING_POPE.latin, bishopName: none } },
        leftAside: { names: 0 },
      },
    );
  });

  test('un nom dont une seule forme est saisie revient : la saisie le permet', () => {
    const popeName = { accusative: 'Leonem', ablative: '' };
    expect(changeData({ settings: { ...CONTENT.settings, popeName } })).toMatchObject({
      content: { settings: { popeName } },
      leftAside: { names: 0 },
    });
  });

  test('un jour de création absent ou impossible ne fait pas refuser le fichier', () => {
    for (const createdOn of [undefined, 3, 'hier', '2027-02-29']) {
      expect(change({ createdOn })).toMatchObject({ kind: 'ready', createdOn: null });
    }
    expect(change({ createdOn: '2028-02-29' })).toMatchObject({ createdOn: '2028-02-29' });
  });

  test('des parties vides donnent les valeurs de départ', () => {
    const personal = { favourites: [], intentions: [], prayedDays: [] };
    // Le lecteur de `diary` a ses propres valeurs de départ : un fichier sans elles les donne.
    const diary = { lectio: {} };
    const empty = {
      settings: {},
      reminders: { reminders: [] },
      novenas: [],
      personal,
      bibleNotes: { marks: [] },
      bookNotes: { marks: [] },
      diary,
    };
    expect(changeData(empty)).toMatchObject({
      content: { ...EMPTY, settings: parseSettings({}) },
      leftAside: NOTHING_LEFT_ASIDE,
    });
  });
});
