// Commande « liturgie:mesurer » de bout en bout : vrais processus Node, sous les deux modes, sur une base
// au schéma courant sans aucun texte, écrite dans un dossier temporaire. Le moteur y calcule chaque jour
// (aucune fête, aucun propre) : la commande se teste sans la base de contenu. Aucune durée n'est jugée.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CONTENT_DATABASE_SCHEMA_SQL } from '@vigilia/content-schema';
import type { WorkerMeasurement } from '../../src/liturgy/measure-command.ts';

const COMMAND_PATH = fileURLToPath(new URL('../../src/measure-liturgy.ts', import.meta.url));
const FINGERPRINT = `sha256:${'a'.repeat(64)}`;
/** Trois processus Node par essai, plusieurs secondes sur un poste chargé. */
const COMMAND_TIMEOUT = 180_000;

let directory: string;

/** Base au schéma courant, sans texte ni fête. */
function writeEmptyDatabase(path: string): void {
  const database = new DatabaseSync(path);
  try {
    database.exec(CONTENT_DATABASE_SCHEMA_SQL);
    database.prepare("INSERT INTO metadata (name, value) VALUES ('content_fingerprint', ?)").run(FINGERPRINT);
  } finally {
    database.close();
  }
}

const runCommand = (...args: string[]) =>
  spawnSync(
    process.execPath,
    ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', COMMAND_PATH, ...args],
    { encoding: 'utf8' },
  );

beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), 'vigilia-mesurer-'));
  writeEmptyDatabase(join(directory, 'empty.sqlite'));
});

afterAll(() => rmSync(directory, { recursive: true, force: true }));

describe('liturgie:mesurer', () => {
  it(
    'mesure chaque mode dans un vrai processus et écrit le rapport : code 0',
    () => {
      const output = join(directory, 'report');
      const base = join(directory, 'empty.sqlite');
      const run = runCommand('--from', '2026', '--to', '2026', '--base', base, '--output', output);
      expect(run.status, run.stderr).toBe(0);
      const lines = run.stdout.split('\n');
      expect(lines[0]).toContain('2026-2026 (365 jours)');
      expect(lines).toContain('Node :');
      expect(lines).toContain('Node sans compilation à la volée (--jitless) :');
      const report = JSON.parse(readFileSync(join(output, 'performance.json'), 'utf8')) as {
        range: unknown;
        modes: Record<string, WorkerMeasurement>;
      };
      expect(report.range).toEqual({ firstYear: 2026, lastYear: 2026, days: 365 });
      expect(
        Object.entries(report.modes).map(([id, mode]) => [id, mode.hasWebAssembly, mode.contentFingerprint]),
      ).toEqual([
        ['jit', true, FINGERPRINT],
        ['jitless', false, FINGERPRINT],
      ]);
      for (const { warm, warmFreshTexts } of Object.values(report.modes)) {
        expect([warm.days, warmFreshTexts.days]).toEqual([364, 364]);
        // Lectures comptées : le moteur cherche les propres, même absents.
        expect(warmFreshTexts.textLookups.median).toBeGreaterThan(0);
        expect(warmFreshTexts.sqlQueries.median).toBeGreaterThan(0);
      }
    },
    COMMAND_TIMEOUT,
  );

  it(
    'mesure impossible : code 2, avec la raison et sans rapport',
    () => {
      const output = join(directory, 'none');
      const absent = runCommand('--base', join(directory, 'absente.sqlite'), '--output', output);
      expect(absent.status).toBe(2);
      expect(absent.stderr).toMatch(/^Mesure impossible : Node, code 1 : Base de contenu absente : /mu);
      expect(existsSync(output)).toBe(false);
      const unknown = runCommand('--check');
      expect(unknown.status).toBe(2);
      expect(unknown.stderr).toMatch(/^Mesure impossible : Argument inconnu .*--check\nUsage : /mu);
    },
    COMMAND_TIMEOUT,
  );
});
