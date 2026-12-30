// Les deux vraies bibliothèques. Ni la CI ni un clone n'ont content/private : sans lui, ces tests se sautent, en le disant,
// sauf celui du clone, qui a les textes du dépôt. Aucun texte n'est cité : des nombres et des noms de sources seulement.
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { isPublishableRightsStatus, type RosaryTexts } from '@vigilia/content-schema';
import { assembleLibrary } from '../src/library/library-assembly.ts';
import { CATALOGUE_BIBLES } from '../src/library/library-catalogue.ts';
import type { LibraryKind } from '../src/library/library-database.ts';
import { checkPublicLibrary } from '../src/library/library-rights.ts';
import { LIBRARY_SOURCES } from '../src/library/library-sources.ts';
import { VERSIONED_SOURCE_IDS } from '../src/library/versioned-texts.ts';
import { DEFAULT_CONTENT_PATHS as PATHS } from '../src/paths.ts';
import { loadTextSources } from '../src/text-sources.ts';

/** Versets de chaque Bible, comptés dans ses fichiers les 26 et 27 décembre 2026. */
const VERSE_COUNTS: Readonly<Record<string, number>> = {
  fillion: 35_808,
  vulgate: 35_809,
  tours: 35_806,
  'crampon-1894': 35_730,
  glaire: 35_815,
  crampon: 35_530,
};
/** Ordre du choix dans l'app. */
const BIBLE_IDS = Object.keys(VERSE_COUNTS);
/** Bibles de la bibliothèque publique, dans le même ordre. */
const PUBLIC_BIBLE_IDS = ['fillion', 'crampon-1894', 'glaire'];

const hasFolder = (id: string) =>
  [PATHS.versionedLibraryTexts, PATHS.privateLibraryTexts].some((directory) =>
    existsSync(join(directory, id)),
  );
const hasOwnerTexts = ['bibles', 'chapelets'].every((name) =>
  existsSync(join(PATHS.repositoryRoot, 'content', 'private', name)),
);
const FOLDER_BIBLES = ['bible-fillion', 'bible-tours', 'bible-crampon-1894', 'bible-glaire'];
const isMissing = !hasOwnerTexts || !FOLDER_BIBLES.every(hasFolder);
if (isMissing) console.warn('Textes de la bibliothèque absents (content/private) : tests sautés.');

const directories: string[] = [];
afterAll(() => directories.forEach((directory) => rmSync(directory, { recursive: true, force: true })));

function createDirectory(): string {
  const directory = mkdtempSync(join(tmpdir(), 'vigilia-assemblage-'));
  directories.push(directory);
  return directory;
}

/** Assemble hors du dépôt : les bibliothèques en place ne bougent pas. */
function assemble(kind: LibraryKind, changes: Partial<typeof PATHS> = {}) {
  const directory = createDirectory();
  const lines: string[] = [];
  const paths = {
    ...PATHS,
    publicLibrary: join(directory, 'publique.sqlite'),
    privateLibrary: join(directory, 'privee.sqlite'),
    publicBooks: join(directory, 'livres-publics.sqlite'),
    privateBooks: join(directory, 'livres-prives.sqlite'),
    ...changes,
  };
  const { library, books } = assembleLibrary({ paths, kind, report: (line) => lines.push(line) });
  return { path: library, books, lines };
}

function readRows(path: string, sql: string): unknown[][] {
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    return database
      .prepare(sql)
      .all()
      .map((row) => Object.values(row));
  } finally {
    database.close();
  }
}

const readColumn = (path: string, sql: string) => readRows(path, sql).flat();
const listProblems = (path: string, directory = PATHS.sourcesDirectory) =>
  checkPublicLibrary(path, loadTextSources(directory)).problems;
/** Suites de six mots d'un texte, sans accent ni signe. */
function listRuns(text: string): string[] {
  const words =
    text
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? [];
  return words.slice(5).map((_, index) => words.slice(index, index + 6).join(' '));
}
const COUNT_VERSES = `SELECT bibles.id, count(*) FROM bibles JOIN verses ON verses.bible = bibles.id
  GROUP BY bibles.id ORDER BY bibles.position`;

describe('clone du dépôt, comme en CI', { timeout: 300_000 }, () => {
  test('bibliothèque publique : les textes que le dépôt admet, tous, et rien d’autre', () => {
    const { path } = assemble('public', { privateLibraryTexts: join(createDirectory(), 'aucun') });
    const [content] = readColumn(path, "SELECT content FROM documents WHERE name = 'sources'");
    const entered = (JSON.parse(String(content)) as { id: string }[]).map(({ id }) => id);
    expect(entered.sort()).toEqual([...VERSIONED_SOURCE_IDS].sort());
    expect(readRows(path, COUNT_VERSES)).toEqual(PUBLIC_BIBLE_IDS.map((id) => [id, VERSE_COUNTS[id]]));
    expect(listProblems(path)).toEqual([]);
  });
});

describe.skipIf(isMissing)('bibliothèque privée', { timeout: 300_000 }, () => {
  let path: string;
  let lines: string[];
  // La construction relit chaque verset des Bibles du propriétaire, et s'arrête au premier mot changé.
  beforeAll(() => void ({ path, lines } = assemble('private')), 300_000);

  test('six Bibles dans l’ordre du choix, aucun verset perdu', () => {
    expect(readRows(path, COUNT_VERSES)).toEqual(BIBLE_IDS.map((id) => [id, VERSE_COUNTS[id]]));
  });

  test('chaque Bible a son nom', () => {
    const names = readColumn(path, 'SELECT name FROM bibles');
    expect(new Set(names).size).toBe(BIBLE_IDS.length);
    expect(names).toContain('Néo-Crampon');
  });

  test.skipIf(!hasFolder('chapelets'))('les chapelets pas à pas et les méditations y sont tous deux', () => {
    const names = readColumn(path, "SELECT name FROM documents WHERE name LIKE 'rosar%' ORDER BY name");
    expect(names).toEqual(['rosaries', 'rosary']);
  });

  test('aucune adresse électronique dans les annuaires d’églises', () => {
    const contents = readRows(path, "SELECT name, content FROM documents WHERE name LIKE 'churches/%'");
    const withEmail = contents.filter(([, content]) =>
      /[\p{L}\p{N}]@ ?[\p{L}\p{N}-]+\.\p{L}/u.test(String(content)),
    );
    // Les noms des documents seulement : un échec ne montre aucune adresse.
    expect(withEmail.map(([name]) => name)).toEqual([]);
  });

  test('le code du dépôt ne cite pas les méditations du chapelet', () => {
    const [content] = readColumn(path, "SELECT content FROM documents WHERE name = 'rosary'");
    const { mysteries } = JSON.parse(String(content)) as RosaryTexts;
    const schema = readFileSync(
      join(PATHS.repositoryRoot, 'packages', 'content-schema', 'src', 'library-schema.ts'),
      'utf8',
    );
    const quoted = new Set(listRuns(schema));
    const texts = Object.values(mysteries).flatMap((series) =>
      series.flatMap(({ title, passage, offering, meditation, grace }) => [
        ...[title, offering, grace],
        ...passage,
        ...meditation,
      ]),
    );
    expect(texts.length).toBeGreaterThan(0);
    // Un nombre : un échec ne montre aucun texte.
    expect(texts.flatMap(listRuns).filter((run) => quoted.has(run)).length).toBe(0);
  });

  test('le compte rendu ne dit manquer que ce qui n’est pas sur ce poste', () => {
    const given = new Set([...CATALOGUE_BIBLES.map(({ sourceId }) => sourceId), 'chapelet-documents']);
    // Une source dont la fiche se prépare encore : ses textes restent dehors, ce qu'une autre ligne dit.
    const expected = LIBRARY_SOURCES.filter(
      ({ id, standsInFor }) => !hasFolder(id) && !given.has(id) && !(standsInFor && hasFolder(standsInFor)),
    );
    expect(lines.filter((line) => line.startsWith('Il manque'))).toEqual(
      expected.map(({ id, brings }) => `Il manque ${brings} (${id}) : pas de textes sur ce poste.`),
    );
  });

  test('deux assemblages, les mêmes octets', () => {
    // Comparés en oui ou non : un échec n'affiche ni texte ni octets.
    expect(readFileSync(assemble('private').path).equals(readFileSync(path))).toBe(true);
  });
});

const BOOK_SOURCE_IDS = LIBRARY_SOURCES.filter(({ isBook }) => isBook).map(({ id }) => id);
const isWithoutBooks = !BOOK_SOURCE_IDS.some(hasFolder);

describe.skipIf(isWithoutBooks)('livres à lire', { timeout: 300_000 }, () => {
  test('dans leur base et dans elle seule ; petite, et publiable pour ce que disent les fiches', () => {
    for (const kind of ['private', 'public'] as const) {
      const { path, books } = assemble(kind);
      const named = "SELECT name FROM documents WHERE name = 'books' OR name LIKE 'book/%'";
      expect(readColumn(path, named)).toEqual([]);
      expect(readColumn(books, named).length).toBeGreaterThan(1);
      const [words] = readColumn(books, 'SELECT sum(length(CAST(content AS BLOB))) FROM documents');
      expect(statSync(books).size / Number(words)).toBeLessThan(1.15);
      if (kind === 'public') expect(listProblems(books)).toEqual([]);
    }
  });
});

describe.skipIf(isMissing)('bibliothèque publique', { timeout: 300_000 }, () => {
  test('rien que les sources dont la fiche est publiable', () => {
    const { path } = assemble('public');
    const publishable = loadTextSources(PATHS.sourcesDirectory)
      .filter(({ rightsStatus }) => isPublishableRightsStatus(rightsStatus))
      .map(({ id }): unknown => id);
    const [content] = readColumn(path, "SELECT content FROM documents WHERE name = 'sources'");
    const entered = (JSON.parse(String(content)) as { id: string }[]).map(({ id }) => id);
    expect(entered.length).toBeGreaterThan(0);
    expect(entered.filter((id) => !publishable.includes(id))).toEqual([]);
    expect(readColumn(path, 'SELECT id FROM bibles ORDER BY position')).toEqual(PUBLIC_BIBLE_IDS);
    expect(readColumn(path, "SELECT name FROM documents WHERE name IN ('rosary', 'devotions')")).toEqual([]);
    expect(listProblems(path)).toEqual([]);
  });

  test('changer le statut d’une fiche suffit à retirer sa source', () => {
    const sourcesDirectory = join(createDirectory(), 'sources');
    mkdirSync(sourcesDirectory);
    cpSync(PATHS.sourcesDirectory, sourcesDirectory, { recursive: true });
    const file = join(sourcesDirectory, 'bible-glaire.json');
    const sheet = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
    writeFileSync(file, JSON.stringify({ ...sheet, rightsStatus: 'a_clarifier' }));
    const { path, lines } = assemble('public', { sourcesDirectory });
    expect(lines).toContain('bible-glaire : statut « a_clarifier », hors de la bibliothèque publique.');
    const others = PUBLIC_BIBLE_IDS.filter((id) => id !== 'glaire');
    expect(readRows(path, COUNT_VERSES)).toEqual(others.map((id) => [id, VERSE_COUNTS[id]]));
    expect(readColumn(path, "SELECT name FROM documents WHERE name LIKE 'commentary/vigouroux/%'")).toEqual(
      [],
    );
    expect(listProblems(path, sourcesDirectory)).toEqual([]);
  });
});
