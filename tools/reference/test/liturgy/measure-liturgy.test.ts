// Commande « liturgie:mesurer » de bout en bout : vrais processus Node, sous les deux modes, sur une base
// au schéma courant sans aucun texte, écrite dans un dossier temporaire. Le moteur y calcule chaque jour
// (aucune fête, aucun propre) : la commande se teste sans la base de contenu. Aucune durée n'est jugée.
// Les heures (`--hours`) demandent un office et un gabarit : la seconde base a une fête fictive chaque jour, et des
// gabarits réduits à un titre.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CONTENT_DATABASE_SCHEMA_SQL } from '@vigilia/content-schema';
import { convertDayOfYearToDate, formatCivilDate, OFFICE_HOURS } from '@vigilia/liturgy-engine';
import type { WorkerHoursMeasurement, WorkerMeasurement } from '../../src/liturgy/measure-command.ts';
import type { ProcessorLoad } from '../../src/liturgy/processor-load.ts';

const COMMAND_PATH = fileURLToPath(new URL('../../src/measure-liturgy.ts', import.meta.url));
const FINGERPRINT = `sha256:${'a'.repeat(64)}`;
/** Trois processus Node par essai, plusieurs secondes sur un poste chargé. */
const COMMAND_TIMEOUT = 180_000;

let directory: string;

/** Base au schéma courant, sans texte ni fête, à compléter. */
function writeDatabase(path: string, fill: (database: DatabaseSync) => void = () => undefined): void {
  const database = new DatabaseSync(path);
  try {
    database.exec(CONTENT_DATABASE_SCHEMA_SQL);
    database.prepare("INSERT INTO metadata (name, value) VALUES ('content_fingerprint', ?)").run(FINGERPRINT);
    database.exec('BEGIN');
    fill(database);
    database.exec('COMMIT');
  } finally {
    database.close();
  }
}

/** Une fête fictive chaque jour de l'année, et les six gabarits des heures, réduits à un titre. */
function fillWithFictionalOffice(database: DatabaseSync): void {
  database.exec(
    "INSERT INTO sources VALUES ('essai', 'Essai', '[]', '', '', '', 'libre', '', '', '', NULL, NULL)",
  );
  const insertText = database.prepare(
    `INSERT INTO texts (domain, file, section, language, position, is_day_dependent, content, source_id)
     VALUES ('horas', ?, ?, 'la', 0, 0, ?, 'essai')`,
  );
  const insertDay = database.prepare(
    "INSERT INTO calendar_entries VALUES (?, 0, ?, 'Festum fictum', '', 'essai')",
  );
  for (const hour of ['Matutinum', 'Laudes', 'Prima', 'Minor', 'Vespera', 'Completorium'])
    insertText.run(`Ordinarium/${hour}`, '__preamble', '#Incipit');
  for (let dayOfYear = 1; dayOfYear <= 366; dayOfYear++) {
    const monthDay = formatCivilDate(convertDayOfYearToDate(2028, dayOfYear)).slice(5);
    insertText.run(`Sancti/${monthDay}`, 'Rank', 'Festum fictum;;Duplex;;3');
    insertDay.run(monthDay, `Sancti/${monthDay}`);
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
  writeDatabase(join(directory, 'empty.sqlite'));
  writeDatabase(join(directory, 'hours.sqlite'), fillWithFictionalOffice);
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
      expect(lines.filter((line) => line.startsWith('- charge du processeur'))).toHaveLength(2);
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
    '--hours : les huit heures de chaque jour, sous les deux modes, dans leur propre rapport',
    () => {
      const output = join(directory, 'hours-report');
      const base = join(directory, 'hours.sqlite');
      const run = runCommand('--hours', '--from', '2026', '--to', '2026', '--base', base, '--output', output);
      expect(run.status, run.stderr).toBe(0);
      expect(run.stdout).toMatch(/^Mesure des heures de l’office, 2026-2026 \(365 jours\)/u);
      expect(existsSync(join(output, 'performance.json'))).toBe(false);
      const report = JSON.parse(readFileSync(join(output, 'performance-hours.json'), 'utf8')) as {
        subject: string;
        modes: Record<string, WorkerHoursMeasurement & { processorLoad: ProcessorLoad | null }>;
      };
      expect(report.subject).toBe('hours');
      expect(Object.entries(report.modes).map(([id, mode]) => [id, mode.hasWebAssembly])).toEqual([
        ['jit', true],
        ['jitless', false],
      ]);
      for (const { warmFreshTexts, processorLoad } of Object.values(report.modes)) {
        expect(warmFreshTexts.days).toBe(364);
        expect(Object.keys(warmFreshTexts.hours)).toEqual([...OFFICE_HOURS]);
        expect(warmFreshTexts.textLookups.median).toBeGreaterThan(0);
        expect(processorLoad === null || (processorLoad.total >= 0 && processorLoad.total <= 1)).toBe(true);
      }
    },
    COMMAND_TIMEOUT,
  );

  it(
    '--hours sur une base sans gabarit ni office : code 2, avec la raison',
    () => {
      const run = runCommand('--hours', '--base', join(directory, 'empty.sqlite'), '--output', directory);
      expect(run.status).toBe(2);
      expect(run.stderr).toMatch(/^Mesure impossible : Node, code 1 : /mu);
      expect(existsSync(join(directory, 'performance-hours.json'))).toBe(false);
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
