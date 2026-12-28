// La vraie bibliothèque de l'app, assemblée depuis content/bibliotheque et, s'il est là, content/private/bibliotheque.
// Aucun texte n'est cité : des nombres et des noms de sources seulement.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, test } from 'vitest';
import { assembleLibrary } from '../src/library/library-assembly.ts';
import { checkPublicLibrary } from '../src/library/library-rights.ts';
import { LIBRARY_SOURCES } from '../src/library/library-sources.ts';
import { DEFAULT_CONTENT_PATHS as PATHS } from '../src/paths.ts';
import { loadTextSources } from '../src/text-sources.ts';

const directories: string[] = [];
afterAll(() => directories.forEach((directory) => rmSync(directory, { recursive: true, force: true })));

function createDirectory(): string {
  const directory = mkdtempSync(join(tmpdir(), 'vigilia-assemblage-'));
  directories.push(directory);
  return directory;
}

/** Assemble hors du dépôt. Sans `withPrivate`, comme la CI et un clone. */
function assemble({ withPrivate = false, sourcesDirectory = PATHS.sourcesDirectory } = {}) {
  const directory = createDirectory();
  const lines: string[] = [];
  const privateLibraryTexts = withPrivate ? PATHS.privateLibraryTexts : join(directory, 'aucun');
  const paths = {
    ...PATHS,
    sourcesDirectory,
    privateLibraryTexts,
    publicLibrary: join(directory, 'b.sqlite'),
  };
  return { path: assembleLibrary({ paths, report: (line) => lines.push(line) }), lines };
}

function readColumn(path: string, sql: string): unknown[] {
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    return database
      .prepare(sql)
      .all()
      .flatMap((row) => Object.values(row));
  } finally {
    database.close();
  }
}

const IN_REPOSITORY = LIBRARY_SOURCES.filter(({ place }) => place === 'repository');
const PRIVATE = LIBRARY_SOURCES.filter(({ place }) => place === 'private');

describe('bibliothèque de l’app', { timeout: 120_000 }, () => {
  test('sans content/private : les textes du dépôt entrent, et chaque absence est dite', () => {
    const { path, lines } = assemble();
    expect(readColumn(path, 'SELECT bible, count(*) FROM verses GROUP BY bible ORDER BY bible')).toEqual([
      ...['crampon-1894', 35_730],
      ...['fillion', 35_808],
      ...['glaire', 35_815],
      ...['tours', 35_806],
    ]);
    const missing = PRIVATE.filter(({ standsInFor }) => standsInFor === undefined);
    for (const { id, brings } of missing) {
      expect(lines).toContain(`Il manque ${brings} (${id}) : pas de textes sur ce poste.`);
    }
    expect(lines.filter((line) => line.startsWith('Il manque'))).toHaveLength(missing.length);
    expect(checkPublicLibrary(path, loadTextSources(PATHS.sourcesDirectory)).problems).toEqual([]);
  });

  test('deux assemblages, les mêmes octets', () => {
    // Comparés en oui ou non : un échec n'affiche ni texte ni octets.
    expect(readFileSync(assemble().path).equals(readFileSync(assemble().path))).toBe(true);
  });

  test('changer le statut d’une fiche suffit à retirer sa source', () => {
    const sourcesDirectory = join(createDirectory(), 'sources');
    mkdirSync(sourcesDirectory);
    cpSync(PATHS.sourcesDirectory, sourcesDirectory, { recursive: true });
    const removed = ['bible-tours', 'chaine-d-or-peronne', 'eglises-ember', 'prieres'];
    for (const id of removed) {
      const file = join(sourcesDirectory, `${id}.json`);
      const sheet = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
      writeFileSync(file, JSON.stringify({ ...sheet, rightsStatus: 'a_clarifier' }));
    }
    const { path, lines } = assemble({ sourcesDirectory });
    for (const id of removed) expect(lines).toContain(`${id} : statut « a_clarifier », retirée de l’app.`);
    expect(readColumn(path, 'SELECT id FROM bibles ORDER BY position')).toEqual([
      'fillion',
      'crampon-1894',
      'glaire',
    ]);
    expect(readColumn(path, "SELECT count(*) FROM verses WHERE bible = 'tours'")).toEqual([0]);
    const names = readColumn(path, 'SELECT name FROM documents') as string[];
    expect(
      names.filter((name) => /^(?:commentary\/(?:tours|peres\/(?:mt|lc|jn))|churches\/e)/u.test(name)),
    ).toEqual([]);
    expect(names).toContain('devotions');
    expect(checkPublicLibrary(path, loadTextSources(sourcesDirectory)).problems).toEqual([]);
  });

  test.skipIf(!existsSync(PATHS.privateLibraryTexts))('avec content/private : rien ne manque', () => {
    const { path, lines } = assemble({ withPrivate: true });
    expect(lines.filter((line) => line.startsWith('Il manque'))).toEqual([]);
    expect(readColumn(path, 'SELECT count(*) FROM bibles')).toEqual([5]);
    expect(IN_REPOSITORY).toHaveLength(16);
  });
});
