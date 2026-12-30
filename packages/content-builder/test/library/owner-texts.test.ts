// Textes du propriétaire dans la bibliothèque d'essai : ses Bibles, ses méditations, et rien d'eux dans la publique.
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { ContentPaths } from '../../src/paths.ts';
import { assembleLibrary } from '../../src/library/library-assembly.ts';
import { ROSARY_SOURCE_ID } from '../../src/library/library-catalogue.ts';
import type { LibraryKind } from '../../src/library/library-database.ts';
import {
  createLibraryRepository,
  makeBook,
  makeBooks,
  makeSource,
  privateDirectoryOf,
  readMarker,
  withText,
  writeBibles,
  writeFolderBible,
  writeJson,
  writePrivateTexts,
  writeSource,
} from './library-fixtures.ts';

// Chaque test construit une base entière : 5 s ne suffisent pas sur un poste chargé.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

let paths: ContentPaths;
let lines: string[];

const build = (kind: LibraryKind, where: ContentPaths = paths) =>
  assembleLibrary({ paths: where, kind, report: (line) => lines.push(line) }).library;

/** Tables de la base, lues sans le code de l'app. */
function readLibrary(path: string) {
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    const readColumn = (sql: string) =>
      database
        .prepare(sql)
        .all()
        .map((row) => Object.values(row)[0]);
    return {
      bibles: readColumn('SELECT id FROM bibles ORDER BY position'),
      names: readColumn('SELECT name FROM bibles ORDER BY position'),
      statuses: readColumn('SELECT rights_status FROM bibles ORDER BY position'),
      bookCount: readColumn('SELECT id FROM books').length,
      verseBibles: readColumn('SELECT DISTINCT bible FROM verses ORDER BY bible'),
      documents: readColumn('SELECT name FROM documents ORDER BY name'),
      firstFillion: readColumn("SELECT text FROM verses WHERE bible = 'fillion' AND book = 'gn'")[0],
    };
  } finally {
    database.close();
  }
}

beforeEach(() => {
  paths = createLibraryRepository();
  lines = [];
  writePrivateTexts(paths);
});
afterEach(() => rmSync(paths.repositoryRoot, { recursive: true, force: true }));

describe('bibliothèque privée', () => {
  test('ses quatre Bibles, dans l’ordre du choix, et ses méditations', () => {
    expect(readLibrary(build('private'))).toMatchObject({
      bibles: ['fillion', 'vulgate', 'tours', 'crampon'],
      names: ['Bible Fillion', 'Vulgate', 'Bible de Tours', 'Néo-Crampon'],
      statuses: ['a_clarifier', 'a_clarifier', 'a_clarifier', 'licence_ouverte'],
      // La table a les 73 livres, même ceux qu'une source de fantaisie n'a pas.
      bookCount: 73,
      verseBibles: ['crampon', 'fillion', 'tours', 'vulgate'],
      documents: ['rosary', 'sources'],
    });
    expect(lines.filter((line) => line.includes('10 livres, 12 chapitres, 35 versets'))).toHaveLength(4);
  });

  test('une Bible déjà donnée par un dossier n’entre pas deux fois ; les autres prennent leur rang autour', () => {
    writeFolderBible(paths, 'fillion', 1, 'a_clarifier');
    writeFolderBible(paths, 'crampon-1894', 4, 'a_clarifier');
    writeFolderBible(paths, 'glaire', 5, 'licence_ouverte');
    const library = readLibrary(build('private'));
    expect(library.bibles).toEqual(['fillion', 'vulgate', 'tours', 'crampon-1894', 'glaire', 'crampon']);
    expect(library.firstFillion).toBe('dossier fillion, verset 1');
    expect(readFileSync(paths.privateLibrary).includes(readMarker('f'))).toBe(false);
  });

  test('les chapelets pas à pas et ses méditations y sont tous deux', () => {
    writeSource(paths, makeSource('chapelets', 'a_clarifier'));
    writeJson(join(paths.privateLibraryTexts, 'chapelets', 'chapelets.json'), {
      parts: { rosaries: { joyeux: ['pas'] } },
    });
    writeJson(join(paths.privateLibraryTexts, ROSARY_SOURCE_ID, 'passages.json'), {
      parts: { rosaries: { passages: ['passage'] } },
    });
    expect(readLibrary(build('private')).documents).toEqual(['rosaries', 'rosary', 'sources']);
  });

  test('ses textes absents : le compte rendu le dit, et rien ne s’arrête', () => {
    rmSync(privateDirectoryOf(paths, 'bibles'), { recursive: true });
    rmSync(privateDirectoryOf(paths, 'chapelets'), { recursive: true });
    expect(readLibrary(build('private'))).toMatchObject({ bibles: [], documents: ['sources'] });
    expect(lines).toContain('Bibles absentes de content/private/bibles.');
    expect(lines).toContain('Documents du chapelet absents de content/private/chapelets.');
    expect(lines).toContain('Il manque la Vulgate (bible-vulgate) : pas de textes sur ce poste.');
  });

  test('ses textes présents ne sont pas dits manquants', () => {
    build('private');
    expect(lines.join('\n')).not.toMatch(/Il manque.*(bible-vulgate|bible-fillion|chapelet-documents)/);
  });
});

describe('bibliothèque publique', () => {
  test('rien de ses textes, pas même la Bible à licence ouverte', () => {
    const path = build('public');
    expect(readLibrary(path)).toMatchObject({ bibles: [], verseBibles: [], documents: ['sources'] });
    const bytes = readFileSync(path);
    for (const words of [...(['v', 'f', 'r', 'c'] as const).map(readMarker), 'fantaisie', 'Offrande']) {
      expect(bytes.includes(words), words).toBe(false);
    }
  });
});

test('mêmes sources, mêmes octets, ici et ailleurs', () => {
  const first = readFileSync(build('private'));
  const elsewhere = createLibraryRepository();
  try {
    writePrivateTexts(elsewhere);
    expect(readFileSync(build('private', elsewhere)).equals(first)).toBe(true);
  } finally {
    rmSync(elsewhere.repositoryRoot, { recursive: true, force: true });
  }
});

describe('construction refusée : l’ancien fichier reste, et rien d’autre', () => {
  let before: Buffer;

  beforeEach(() => void (before = readFileSync(build('private'))));

  function expectRefusal(message: RegExp): void {
    expect(() => build('private')).toThrow(message);
    expect(readFileSync(paths.privateLibrary).equals(before)).toBe(true);
    const others = readdirSync(dirname(paths.privateLibrary)).filter((name) => name.includes('.sqlite'));
    expect(others.sort()).toEqual(['bibliotheque.sqlite', 'livres.sqlite']);
  }

  test('fiche absente : le message dit laquelle', () => {
    rmSync(join(paths.sourcesDirectory, 'bible-tours.json'));
    expectRefusal(/Fiche absente : content\/sources\/bible-tours\.json/);
  });

  test('fiche fautive', () => {
    writeFileSync(join(paths.sourcesDirectory, 'bible-tours.json'), '{}');
    expectRefusal(/Fiches de sources invalides/);
  });

  test('verset vide dans la source', () => {
    const [genesis = makeBook('gn'), ...others] = makeBooks();
    const emptied = withText(genesis, 'c', {
      1: { 1: 'verset 1', 2: ' ', 3: 'verset 3' },
      2: { 1: 'verset 1' },
    });
    writeBibles(privateDirectoryOf(paths, 'bibles'), [emptied, ...others]);
    expectRefusal(/crampon, gn 1, 2 : texte vide/);
  });

  test('chapitre annoncé, absent du texte', () => {
    const [genesis = makeBook('gn'), ...others] = makeBooks();
    // Le chapitre 2 manque ; le compte annoncé reste juste, seul le numéro est faux.
    const holed = withText(genesis, 'c', { 1: { 1: 'verset 1' }, 3: { 1: 'verset 1' } });
    writeBibles(privateDirectoryOf(paths, 'bibles'), [holed, ...others]);
    expectRefusal(/crampon, gn : 2 chapitres, 2 annoncés/);
  });
});
