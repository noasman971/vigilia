// Construction de l'index, sans FTS5 : ordre des gestes, arrêt, échec, ménage.
import { describe, expect, test } from 'vitest';
import { makeIndexFileName, openSearchIndex, readContentPath } from '../../src/search/build-index.ts';
import { createFakeContent, createFakeFolder } from './fake-folder.ts';

const CONTENT_PATH = "/data/l'app/contenu/contenu-0123.db";
const NAME = 'recherche-contenu-0123-v2.db';
const PARTIAL = `${NAME}.partiel`;

describe('nom et chemin', () => {
  test.each([CONTENT_PATH, 'C:\\données\\contenu-0123.db'])('nomme l’index d’après la base %s', (path) => {
    expect(makeIndexFileName(path)).toBe(NAME);
  });

  test('demande à SQLite le chemin de la base ouverte', () => {
    expect(readContentPath(createFakeContent(CONTENT_PATH))).toBe(CONTENT_PATH);
    expect(() => readContentPath(createFakeContent(''))).toThrow();
  });
});

describe('openSearchIndex', () => {
  test('construit sous un nom provisoire, ferme, renomme, puis ouvre', async () => {
    const folder = createFakeFolder();
    const input = { folder, contentPath: CONTENT_PATH, signal: { aborted: false } };
    expect(await openSearchIndex(input)).not.toBeNull();
    expect(folder.steps).toEqual([
      `open ${PARTIAL}`,
      `close ${PARTIAL}`,
      `rename ${PARTIAL} ${NAME}`,
      `open ${NAME}`,
    ]);
    expect(folder.statements.filter((sql) => sql.includes('INSERT'))).toHaveLength(3);
    // L'apostrophe du chemin est doublée, et l'index ouvert ne s'écrit plus.
    expect(folder.statements.at(-1)).toBe(
      "ATTACH '/data/l''app/contenu/contenu-0123.db' AS content; PRAGMA query_only = 1",
    );
  });

  test('ouvre un index déjà fait, et efface ceux d’autres bases et d’avant', async () => {
    const others = ['recherche-contenu-9999-v2.db', 'recherche-contenu-0123-v1.db'];
    const folder = createFakeFolder([...others, NAME, PARTIAL]);
    await openSearchIndex({ folder, contentPath: CONTENT_PATH, signal: { aborted: false } });
    expect(folder.steps).toEqual([
      ...others.map((name) => `remove ${name}`),
      `remove ${PARTIAL}`,
      `open ${NAME}`,
    ]);
    expect(folder.statements.some((sql) => sql.includes('INSERT'))).toBe(false);
  });

  test('s’arrête entre deux tranches, sans rien laisser', async () => {
    const folder = createFakeFolder();
    const signal = { aborted: false };
    folder.onSlice = () => {
      signal.aborted = true;
    };
    expect(await openSearchIndex({ folder, contentPath: CONTENT_PATH, signal })).toBeNull();
    expect(folder.statements.filter((sql) => sql.includes('INSERT'))).toHaveLength(1);
    expect(folder.steps).toEqual([`open ${PARTIAL}`, `close ${PARTIAL}`, `remove ${PARTIAL}`]);
  });

  test('efface l’essai manqué, et rend l’erreur', async () => {
    const folder = createFakeFolder();
    folder.failOn = 'fts5';
    const input = { folder, contentPath: CONTENT_PATH, signal: { aborted: false } };
    await expect(openSearchIndex(input)).rejects.toThrow('factice');
    expect(folder.files.size).toBe(0);
    expect(folder.steps.at(-1)).toBe(`remove ${PARTIAL}`);
  });
});
