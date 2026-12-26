// Bibliothèque construite avec les vraies sources du propriétaire (content/private/bibles, chapelets), que ni la CI ni un
// clone n'ont : sans elles, ces tests se sautent, en le disant. Aucun texte n'est cité : des nombres seulement.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, test } from 'vitest';
import { buildLibrary } from '../src/library/library-build.ts';
import { checkPublicLibrary } from '../src/library/library-rights.ts';
import { DEFAULT_CONTENT_PATHS as PATHS } from '../src/paths.ts';
import { loadTextSources } from '../src/text-sources.ts';

const SOURCES = join(PATHS.repositoryRoot, 'content', 'private');
const isMissing = !existsSync(join(SOURCES, 'bibles')) || !existsSync(join(SOURCES, 'chapelets'));
if (isMissing) console.warn('Sources de la bibliothèque absentes (content/private) : tests sautés.');

/** Versets de chaque Bible, comptés dans ses sources le 26 décembre 2026. */
const VERSE_COUNTS = { crampon: 35_530, fillion: 35_808, tours: 35_806, vulgate: 35_809 };

const directories: string[] = [];
afterAll(() => directories.forEach((directory) => rmSync(directory, { recursive: true, force: true })));

/** Construit hors du dépôt : la bibliothèque en place ne bouge pas. */
function build(kind: 'public' | 'private'): string {
  const directory = mkdtempSync(join(tmpdir(), 'vigilia-vraie-bibliotheque-'));
  directories.push(directory);
  const paths = {
    ...PATHS,
    publicLibrary: join(directory, 'publique.sqlite'),
    privateLibrary: join(directory, 'privee.sqlite'),
  };
  return buildLibrary({ paths, kind, report: () => undefined });
}

/** Lignes d'une requête, chacune en liste de valeurs. */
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

describe.skipIf(isMissing)('vraies sources', { timeout: 120_000 }, () => {
  test('quatre Bibles, aucun verset perdu ; deux constructions, les mêmes octets', () => {
    // La construction relit chaque verset dans la source, et s'arrête au premier mot changé.
    const path = build('private');
    const counts = readRows(path, 'SELECT bible, count(*) FROM verses GROUP BY bible ORDER BY bible');
    expect(counts).toEqual(Object.entries(VERSE_COUNTS));
    expect(readRows(path, 'SELECT name FROM documents')).toEqual([['rosary']]);
    // Comparés en oui ou non : un échec n'affiche ni texte ni octets.
    expect(readFileSync(build('private')).equals(readFileSync(path))).toBe(true);
  });

  test('version publique : rien que ce que les fiches autorisent', () => {
    const path = build('public');
    const sources = loadTextSources(PATHS.sourcesDirectory);
    checkPublicLibrary(path, sources);
    const allowed = sources
      .filter(({ rightsStatus }) => rightsStatus === 'libre' || rightsStatus === 'licence_ouverte')
      .map(({ id }) => id);
    const published = readRows(path, 'SELECT source_id FROM bibles').flat();
    expect(published.filter((id) => !allowed.some((source) => source === id))).toEqual([]);
    expect(readRows(path, 'SELECT DISTINCT bible FROM verses ORDER BY bible')).toEqual(
      readRows(path, 'SELECT id FROM bibles ORDER BY id'),
    );
  });
});
