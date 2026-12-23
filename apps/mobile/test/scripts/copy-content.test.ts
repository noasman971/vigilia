// Copie de la base dans les actifs de l'app, sur de petites bases temporaires.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
  CONTENT_DATABASE_SCHEMA_SQL,
  CONTENT_DATABASE_SCHEMA_VERSION,
} from '@vigilia/content-schema/database-schema';

const SCRIPT = fileURLToPath(new URL('../../scripts/copy-content.mjs', import.meta.url));

let folder: string;
let source: string;
let destination: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'vigilia-copie-'));
  source = join(folder, 'public.sqlite');
  destination = join(folder, 'assets', 'content', 'contenu.db');
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

function buildSource({ kind = 'public', version = CONTENT_DATABASE_SCHEMA_VERSION, note = 'a' } = {}): void {
  rmSync(source, { force: true });
  const database = new DatabaseSync(source);
  database.exec(`${CONTENT_DATABASE_SCHEMA_SQL};
    INSERT INTO metadata (name, value) VALUES ('database_kind', '${kind}'), ('built_at', '${note}');
    PRAGMA user_version = ${version};`);
  database.close();
}

function copy() {
  const { status, stdout, stderr } = spawnSync(process.execPath, [SCRIPT, source, destination], {
    encoding: 'utf8',
  });
  return { status, stdout, stderr };
}

describe('copy-content.mjs', { timeout: 60_000 }, () => {
  test('copie la base, ne refait rien si elle est à jour, et suit un changement', () => {
    buildSource();
    expect(copy()).toMatchObject({ status: 0 });
    expect(readFileSync(destination)).toEqual(readFileSync(source));
    expect(readdirSync(join(folder, 'assets', 'content'))).toEqual(['contenu.db']);

    utimesSync(destination, 1, 1);
    expect(copy().stdout).toContain('déjà à jour');
    expect(statSync(destination).mtimeMs).toBe(1000);

    // Même taille, autre contenu : seul le MD5 le voit.
    buildSource({ note: 'b' });
    expect(statSync(source).size).toBe(statSync(destination).size);
    expect(copy()).toMatchObject({ status: 0 });
    expect(readFileSync(destination)).toEqual(readFileSync(source));
  });

  test('base absente : dit quoi lancer', () => {
    const { status, stderr } = copy();
    expect(status).toBe(1);
    expect(stderr).toContain("Base absente. Lancez d'abord : npm run contenu");
  });

  test.each([
    ['privée', { kind: 'private' }, /genre « private »/],
    ['d’un autre schéma', { version: 1 }, /schéma 1, attendu 2/],
  ])('refuse une base %s', (_label, options, message) => {
    buildSource(options);
    const { status, stderr } = copy();
    expect(status).toBe(1);
    expect(stderr).toMatch(message);
    expect(existsSync(destination)).toBe(false);
  });
});
