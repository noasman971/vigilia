// Construction de la bibliothèque dans un dépôt de fantaisie : droits, clone sans sources, mêmes octets, ancien fichier gardé.
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { RightsStatus } from '@vigilia/content-schema';
import { loadTextSources } from '../../src/text-sources.ts';
import type { ContentPaths } from '../../src/paths.ts';
import { buildLibrary } from '../../src/library/library-build.ts';
import { ROSARY_SOURCE_ID } from '../../src/library/library-catalogue.ts';
import { checkPublicLibrary } from '../../src/library/library-rights.ts';
import {
  createLibraryRepository,
  makeBook,
  makeBooks,
  makeSource,
  privateDirectoryOf,
  readMarker,
  withText,
  writeBibles,
  writePrivateTexts,
  writeSource,
} from './library-fixtures.ts';

let paths: ContentPaths;
let lines: string[];

const build = (kind: 'public' | 'private', where: ContentPaths = paths) =>
  buildLibrary({ paths: where, kind, report: (line) => lines.push(line) });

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
      kind: readColumn("SELECT value FROM metadata WHERE name = 'kind'")[0],
      bibles: readColumn('SELECT id FROM bibles ORDER BY position'),
      statuses: readColumn('SELECT rights_status FROM bibles ORDER BY position'),
      books: readColumn('SELECT id FROM books ORDER BY position'),
      verseBibles: readColumn('SELECT DISTINCT bible FROM verses ORDER BY bible'),
      documents: readColumn('SELECT name FROM documents'),
    };
  } finally {
    database.close();
  }
}

/** Vrai si ces mots sont quelque part dans le fichier, dans une table ou non. */
const holds = (path: string, words: string): boolean => readFileSync(path).includes(words);

beforeEach(() => {
  paths = createLibraryRepository();
  lines = [];
});
afterEach(() => rmSync(paths.repositoryRoot, { recursive: true, force: true }));

describe('bibliothèque publique', () => {
  beforeEach(() => writePrivateTexts(paths));

  test('seuls les textes au statut publiable y sont ; des autres, pas un octet', () => {
    const path = build('public');
    expect(path).toBe(paths.publicLibrary);
    expect(readLibrary(path)).toMatchObject({
      kind: 'public',
      bibles: ['crampon'],
      statuses: ['licence_ouverte'],
      verseBibles: ['crampon'],
      documents: [],
    });
    expect(holds(path, readMarker('c'))).toBe(true);
    for (const words of [readMarker('v'), readMarker('f'), readMarker('r'), 'fantaisie', 'Offrande']) {
      expect(holds(path, words), words).toBe(false);
    }
    expect(checkPublicLibrary(path, loadTextSources(paths.sourcesDirectory)).problems).toEqual([]);
  });

  test('elle dit ce qu’elle laisse dehors, et pourquoi', () => {
    build('public');
    const excluded = lines.filter((line) => line.includes('hors de la bibliothèque publique'));
    expect(excluded).toEqual(
      ['bible-fillion', 'bible-vulgate', 'bible-tours', ROSARY_SOURCE_ID].map(
        (id) => `${id} : statut « a_clarifier », hors de la bibliothèque publique.`,
      ),
    );
  });

  test.each<[RightsStatus, boolean]>([
    ['libre', true],
    ['licence_ouverte', true],
    ['a_clarifier', false],
    ['autorisation_requise', false],
  ])('la fiche décide : au statut « %s », le texte y entre : %s', (status, isAdmitted) => {
    writeSource(paths, makeSource('bible-tours', status));
    writeSource(paths, makeSource(ROSARY_SOURCE_ID, status));
    const { bibles, documents } = readLibrary(build('public'));
    expect(bibles.includes('tours')).toBe(isAdmitted);
    expect(documents).toEqual(isAdmitted ? ['rosary'] : []);
  });

  test('aucune Bible publiable : elle est vide, même avec les sources sur le poste', () => {
    writeSource(paths, makeSource('bible-crampon', 'autorisation_requise'));
    expect(readLibrary(build('public'))).toMatchObject({ bibles: [], books: [], verseBibles: [] });
  });
});

describe('bibliothèque privée', () => {
  test('elle a tout, dans l’ordre du choix, et reste dans content/private', () => {
    writePrivateTexts(paths);
    const path = build('private');
    expect(path).toBe(paths.privateLibrary);
    expect(readLibrary(path)).toEqual({
      kind: 'private',
      bibles: ['fillion', 'vulgate', 'tours', 'crampon'],
      statuses: ['a_clarifier', 'a_clarifier', 'a_clarifier', 'licence_ouverte'],
      // Les Maccabées ferment l'Ancien Testament, comme dans la Vulgate.
      books: ['gn', 'jos', 'jb', 'ps', 'is', '1m', '2m', 'mt', 'ac', 'ap'],
      verseBibles: ['crampon', 'fillion', 'tours', 'vulgate'],
      documents: ['rosary'],
    });
    expect(existsSync(paths.publicLibrary)).toBe(false);
    expect(lines.filter((line) => line.includes('10 livres, 12 chapitres, 35 versets'))).toHaveLength(4);
  });
});

describe('clone du dépôt public, sans les sources', () => {
  test.each(['public', 'private'] as const)('bibliothèque %s : valide et vide', (kind) => {
    const path = build(kind);
    expect(readLibrary(path)).toMatchObject({ kind, bibles: [], books: [], verseBibles: [], documents: [] });
    expect(lines.join('\n')).toContain('Bibles absentes de content/private/bibles');
  });

  test('elle passe le contrôle des droits', () => {
    const report = checkPublicLibrary(build('public'), loadTextSources(paths.sourcesDirectory));
    expect(report).toEqual({ problems: [], verseCount: 0, documentCount: 0 });
  });
});

describe('mêmes sources, mêmes octets', () => {
  test.each(['public', 'private'] as const)('bibliothèque %s refaite, et refaite ailleurs', (kind) => {
    writePrivateTexts(paths);
    const first = readFileSync(build(kind));
    expect(readFileSync(build(kind)).equals(first)).toBe(true);
    const elsewhere = createLibraryRepository();
    try {
      writePrivateTexts(elsewhere);
      expect(readFileSync(build(kind, elsewhere)).equals(first)).toBe(true);
    } finally {
      rmSync(elsewhere.repositoryRoot, { recursive: true, force: true });
    }
  });
});

describe('construction refusée : l’ancien fichier reste, et rien d’autre', () => {
  let before: Buffer;

  beforeEach(() => {
    writePrivateTexts(paths);
    before = readFileSync(build('public'));
  });

  function expectRefusal(message: RegExp): void {
    expect(() => build('public')).toThrow(message);
    expect(readFileSync(paths.publicLibrary).equals(before)).toBe(true);
    expect(readdirSync(dirname(paths.publicLibrary))).toEqual(['bibliotheque.sqlite']);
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
