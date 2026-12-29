// Ouverture de la bibliothèque : ce qu'elle rend, et ce qu'elle refuse. Elle peut manquer de textes sans arrêter l'app.
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest';
import { LIBRARY_DATABASE_SCHEMA_VERSION } from '@vigilia/content-schema';
import { createOpenLibrary } from '../../src/library/open-library.ts';
import { createNodeConnection } from '../node-connection.ts';
import {
  createEmptyLibraryDatabase,
  createLibraryDatabase,
  makeRosaryTexts,
  type LibraryOptions,
} from './library-database.ts';

const open = (options?: LibraryOptions) =>
  createOpenLibrary(createNodeConnection(createLibraryDatabase(options)), 'essai.db');

describe('bibliothèque ouverte', () => {
  test('Bibles et livres dans l’ordre voulu, avec tout ce que l’écran montre', () => {
    const library = open();
    expect(library.bibles).toEqual([
      {
        id: 'vulgate',
        name: 'Vulgate',
        detail: 'Latin.',
        language: 'la',
        psalmNumbering: 'vulgate',
        credit: '',
      },
      {
        id: 'crampon',
        name: 'Bible Crampon',
        detail: 'Français.',
        language: 'fr',
        psalmNumbering: 'hebrew',
        credit: 'mention de fantaisie',
      },
    ]);
    expect(library.books).toEqual([
      { id: 'gn', name: 'Genèse', latinName: 'Genesis', section: 'law', chapterCount: 50 },
      { id: 'jn', name: 'Saint Jean', latinName: 'Joannes', section: 'gospels', chapterCount: 21 },
    ]);
  });

  test('un chapitre rend tous ses versets, dans l’ordre, avec ses alinéas', () => {
    const library = open();
    expect(library.readChapter('vulgate', 'gn', 2)).toEqual([
      { number: 1, text: 'vulgate 2, 1', endsParagraph: false },
      { number: 2, text: 'vulgate 2, 2', endsParagraph: true },
      { number: 3, text: 'vulgate 2, 3', endsParagraph: false },
    ]);
    expect(library.readChapter('crampon', 'gn', 2).map(({ text }) => text)).toContain('crampon 2, 1');
  });

  test('un chapitre, un livre ou une Bible absents : vide, sans erreur', () => {
    const library = open();
    expect(library.readChapter('vulgate', 'gn', 99)).toEqual([]);
    expect(library.readChapter('vulgate', 'jn', 1)).toEqual([]);
    expect(library.readChapter('inconnue', 'gn', 1)).toEqual([]);
  });

  test('relu, un chapitre vient de la mémoire ; après quarante autres, il se relit, juste', () => {
    const connection = createNodeConnection(createLibraryDatabase({ chapterCount: 45 }));
    const { readChapter } = createOpenLibrary(connection, 'essai.db');
    const first = readChapter('vulgate', 'gn', 1);
    const second = readChapter('vulgate', 'gn', 2);
    for (let chapter = 3; chapter <= 40; chapter += 1) readChapter('vulgate', 'gn', chapter);
    // Relu à l'instant, le premier est le plus récent : c'est le deuxième qui sort.
    expect(readChapter('vulgate', 'gn', 1)).toBe(first);
    readChapter('vulgate', 'gn', 41);
    expect(readChapter('vulgate', 'gn', 1)).toBe(first);
    const again = readChapter('vulgate', 'gn', 2);
    expect(again).not.toBe(second);
    expect(again).toEqual(second);
  });

  test('rien ne peut y être écrit', () => {
    expect(() => open().rows.all('DELETE FROM verses')).toThrow(/readonly/);
  });

  test('fermée, elle libère le fichier', () => {
    const database = createLibraryDatabase();
    createOpenLibrary(createNodeConnection(database), 'essai.db').close();
    expect(() => database.exec('SELECT 1')).toThrow(/not open/);
  });
});

describe('app construite sans les Bibles', () => {
  test('la bibliothèque vide s’ouvre : ni Bible, ni livre, ni méditation', () => {
    const library = createOpenLibrary(createNodeConnection(createEmptyLibraryDatabase()), 'vide.db');
    expect(library).toMatchObject({ bibles: [], books: [], rosary: null });
    expect(library.readChapter('fillion', 'gn', 1)).toEqual([]);
  });
});

describe('base refusée, et refermée', () => {
  test('la version que l’app lit est celle du constructeur', () => {
    expect(() => open({ version: LIBRARY_DATABASE_SCHEMA_VERSION })).not.toThrow();
  });

  test.each([0, LIBRARY_DATABASE_SCHEMA_VERSION - 1, LIBRARY_DATABASE_SCHEMA_VERSION + 1])(
    'schéma %i',
    (version) => {
      const database = createLibraryDatabase({ version });
      expect(() => createOpenLibrary(createNodeConnection(database), 'autre.db')).toThrow(
        `Bibliothèque au schéma ${version}, attendu : ${LIBRARY_DATABASE_SCHEMA_VERSION} (autre.db).`,
      );
      expect(() => database.exec('SELECT 1')).toThrow(/not open/);
    },
  );

  test('fichier vide, celui que SQLite crée si la base manque', () => {
    const database = new DatabaseSync(':memory:');
    expect(() => createOpenLibrary(createNodeConnection(database), 'vide.db')).toThrow(/schéma 0/);
    expect(() => database.exec('SELECT 1')).toThrow(/not open/);
  });

  test.each([
    [
      'une langue inconnue',
      "UPDATE bibles SET language = 'xx' WHERE id = 'crampon'",
      'bibles.language : la ou fr attendu.',
    ],
    [
      'une numérotation inconnue',
      "UPDATE bibles SET psalm_numbering = 'xx' WHERE id = 'crampon'",
      'bibles.psalm_numbering : vulgate ou hebrew attendu.',
    ],
    ['une partie inconnue', "UPDATE books SET section = 'xx' WHERE id = 'gn'", /^books\.section : /],
    [
      'un nombre de chapitres faux',
      "UPDATE books SET chapter_count = 1.5 WHERE id = 'gn'",
      /chapter_count : entier/,
    ],
    [
      'une table manquante',
      'DROP TABLE documents; DROP TABLE verses; DROP TABLE books',
      /no such table: books/,
    ],
  ])('%s', (_label, sql, message) => {
    const database = createLibraryDatabase();
    database.exec(sql);
    expect(() => createOpenLibrary(createNodeConnection(database), 'essai.db')).toThrow(message);
    expect(() => database.exec('SELECT 1')).toThrow(/not open/);
  });
});

describe('textes du chapelet', () => {
  let warn: MockInstance;

  beforeEach(() => void (warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)));
  afterEach(() => warn.mockRestore());

  test('rendus tels que dans la base, et lus une seule fois', () => {
    const texts = makeRosaryTexts();
    const library = open({ rosary: JSON.stringify(texts) });
    const { rosary } = library;
    expect(rosary).toEqual(texts);
    expect(library.rosary).toBe(rosary);
    expect(warn).not.toHaveBeenCalled();
  });

  test('absents, ce n’est pas une panne', () => {
    expect(open().rosary).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  test.each([
    ['un JSON coupé', '{"mysteries": {"joyful": [{"title": "secret'],
    ['un champ manquant', JSON.stringify({ ...makeRosaryTexts(), prayers: { credo: 'secret' } })],
    // Ici, le message de JSON.parse cite le texte.
    ['un guillemet perdu', '{"title": secret}'],
    ['une liste', '["secret"]'],
    ['rien', ''],
  ])('abîmés (%s) : l’app garde ses Bibles, et la console ne cite aucun texte', (_label, rosary) => {
    const library = open({ rosary });
    expect(library.rosary).toBeNull();
    expect(library.rosary).toBeNull();
    expect(library.readChapter('vulgate', 'gn', 1)).toHaveLength(3);
    expect(warn).toHaveBeenCalledOnce();
    expect(JSON.stringify(warn.mock.calls)).not.toContain('secret');
  });
});
