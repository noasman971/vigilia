// Mesure de l'export, sur un faux export de quelques octets : rien ne vient d'Expo.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { CONTENT_DATABASE_SCHEMA_SQL } from '@vigilia/content-schema/database-schema';
import { LIBRARY_DATABASE_SCHEMA } from '@vigilia/content-schema';

const SCRIPT = fileURLToPath(new URL('../../scripts/measure-export.mjs', import.meta.url));
const CODE = 'app.hbc';
/** Comme Expo : le fichier porte son empreinte, l'extension n'est que dans la liste. */
const CONTENT = { path: 'assets/a1', ext: 'db' };
const LIBRARY = { path: 'assets/b2', ext: 'db' };

let folder: string;
const at = (path: string) => join(folder, path);

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'vigilia-export-'));
  mkdirSync(at('assets'));
  writeFileSync(at(CODE), 'code');
  writeExport([CONTENT, LIBRARY]);
  writeDatabase(CONTENT.path, CONTENT_DATABASE_SCHEMA_SQL, ['database_kind', 'public']);
  writeDatabase(LIBRARY.path, LIBRARY_DATABASE_SCHEMA, ['kind', 'public']);
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

function writeExport(assets: readonly { path: string; ext: string }[], bundle = CODE): void {
  writeFileSync(at('metadata.json'), JSON.stringify({ fileMetadata: { android: { bundle, assets } } }));
}

function writeDatabase(path: string, schema: string, metadata: readonly [string, string] | null): void {
  rmSync(at(path), { force: true });
  const database = new DatabaseSync(at(path));
  database.exec(schema);
  if (metadata !== null) {
    database.prepare('INSERT INTO metadata (name, value) VALUES (?, ?)').run(...metadata);
  }
  database.close();
}

function measure(...options: string[]) {
  // Sans le résumé de la CI : un essai n'y a pas sa place.
  const env = { ...process.env, GITHUB_STEP_SUMMARY: '' };
  const { status, stdout, stderr } = spawnSync(process.execPath, [SCRIPT, folder, ...options], {
    encoding: 'utf8',
    env,
  });
  return { status, stdout, stderr };
}

describe('measure-export.mjs --check', { timeout: 60_000 }, () => {
  test('accepte un export dont toutes les bases sont publiques', () => {
    const { status, stdout } = measure('--check');
    expect(status).toBe(0);
    expect(stdout).toContain('| Base de contenu |');
  });

  test('refuse la bibliothèque privée, si petite soit-elle, et dit quoi lancer', () => {
    writeDatabase(LIBRARY.path, LIBRARY_DATABASE_SCHEMA, ['kind', 'private']);
    const { status, stderr } = measure('--check');
    expect(status).toBe(1);
    expect(stderr).toContain('Base refusée (assets/b2) : genre « private », attendu « public »');
    expect(stderr).toContain('npm run contenu:app -- --publique');
    expect(stderr).not.toContain('plafond dépassé');
  });

  test.each([
    [
      'une base de textes privée',
      () => writeDatabase(CONTENT.path, CONTENT_DATABASE_SCHEMA_SQL, ['database_kind', 'private']),
      /assets\/a1\) : genre « private »/,
    ],
    [
      'une base sans genre',
      () => writeDatabase(LIBRARY.path, LIBRARY_DATABASE_SCHEMA, null),
      /assets\/b2\) : genre « absent »/,
    ],
    [
      'une base illisible',
      () => writeFileSync(at(LIBRARY.path), 'pas une base'),
      /assets\/b2\) : genre « illisible »/,
    ],
    ['un export sans base', () => writeExport([]), /Base de contenu absente/],
    [
      'un code non compilé pour Hermes',
      () => {
        writeFileSync(at('app.js'), 'code');
        writeExport([CONTENT, LIBRARY], 'app.js');
      },
      /non compilé pour Hermes/,
    ],
  ])('refuse %s', (_label, damage, message) => {
    damage();
    const { status, stderr } = measure('--check');
    expect(status).toBe(1);
    expect(stderr).toMatch(message);
  });

  test('sans « --check », mesure seulement', () => {
    writeDatabase(LIBRARY.path, LIBRARY_DATABASE_SCHEMA, ['kind', 'private']);
    expect(measure()).toMatchObject({ status: 0 });
  });
});
