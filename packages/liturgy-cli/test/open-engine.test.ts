// Ouverture de la base dans Node (`src/open-engine.ts`), sans base : chemin par défaut, chemin relatif de
// `--db` lu depuis le dossier donné, fermeture de la base quand sa lecture échoue. L'ouverture réelle est
// remplacée (`@vigilia/content-reader/node`) ; le chemin que `cli.ts` donne est essayé dans
// `command-line.test.ts` (INIT_CWD).
import { isAbsolute, join, resolve } from 'node:path';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { createNodeEnvironment, DEFAULT_DATABASE_PATH } from '../src/open-engine.ts';

const openContentDatabase = vi.hoisted(() => vi.fn());
vi.mock('@vigilia/content-reader/node', () => ({ openContentDatabase }));

const close = vi.fn();

/** Base factice : chaque lecture de lignes échoue. */
const unreadableRows = new Proxy({}, { get: () => () => throwUnreadable() });
function throwUnreadable(): never {
  throw new Error('lecture impossible');
}

beforeEach(() => {
  close.mockReset();
  openContentDatabase.mockReset().mockReturnValue({ rows: unreadableRows, close });
});

/** Chemin demandé à l'ouverture pour une valeur de `--db`. */
function findOpenedPath(databasePath: string | null, workingDirectory: string): unknown {
  expect(() => createNodeEnvironment(workingDirectory).openEngineData(databasePath)).toThrow();
  return openContentDatabase.mock.calls[0]?.[0];
}

describe('createNodeEnvironment', () => {
  const folder = resolve('dossier-de-l-appelant');

  test('sans --db : base publique du dépôt, quel que soit le dossier', () => {
    expect(findOpenedPath(null, folder)).toBe(DEFAULT_DATABASE_PATH);
    expect(isAbsolute(DEFAULT_DATABASE_PATH)).toBe(true);
    expect(DEFAULT_DATABASE_PATH.endsWith(join('content', 'build', 'public.sqlite'))).toBe(true);
  });

  test('chemin relatif : lu depuis le dossier donné ; chemin absolu : tel quel', () => {
    expect(findOpenedPath(join('bases', 'x.sqlite'), folder)).toBe(join(folder, 'bases', 'x.sqlite'));
    openContentDatabase.mockClear();
    const absolute = resolve('ailleurs', 'x.sqlite');
    expect(findOpenedPath(absolute, folder)).toBe(absolute);
  });

  test('lecture du calendrier impossible : erreur rendue telle quelle, base fermée une fois', () => {
    expect(() => createNodeEnvironment(folder).openEngineData('x.sqlite')).toThrow('lecture impossible');
    expect(close).toHaveBeenCalledTimes(1);
  });
});
