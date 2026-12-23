// Ligne de commande de l'oracle : options, jugement des empreintes, codes de sortie. Les codes sont
// aussi vérifiés en lançant la commande elle-même (mode --compare-fingerprints : ni Perl ni copie).
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
  DEFAULT_ORACLE_YEARS,
  ORACLE_EXIT_CODES,
  chooseOracleExitCode,
  judgeLineFingerprints,
  listOracleYears,
  readOracleCommandOptions,
} from '../../src/liturgy/oracle-command.ts';
import { writeLineFingerprints, type LineFingerprintsFile } from '../../src/liturgy/oracle-fingerprints.ts';
import { resolveRepositoryPath } from '../../src/paths.ts';

const DEFAULTS = { jobs: 4, output: resolveRepositoryPath('.cache/reference/liturgy/oracle') };

describe('readOracleCommandOptions', () => {
  test('sans argument : 2020-2050, sans les propres, oracle lancé', () => {
    expect(readOracleCommandOptions([], DEFAULTS)).toEqual({
      firstYear: DEFAULT_ORACLE_YEARS.first,
      lastYear: DEFAULT_ORACLE_YEARS.last,
      shouldIncludePropers: false,
      shouldIncludeOrdinary: false,
      jobs: 4,
      output: DEFAULTS.output,
      isForced: false,
      compareFingerprintsPath: null,
      isRunRequested: true,
    });
  });

  test('chaque option lue ; chemins rendus absolus depuis la racine du dépôt', () => {
    const options = readOracleCommandOptions(
      [
        '--from',
        '2026',
        '--to',
        '2027',
        '--propers',
        '--ordinary',
        '--force',
        '--jobs',
        '2',
        '--output',
        'x/y',
      ],
      DEFAULTS,
    );
    expect(options).toMatchObject({
      firstYear: 2026,
      lastYear: 2027,
      shouldIncludePropers: true,
      shouldIncludeOrdinary: true,
      isForced: true,
      jobs: 2,
      output: resolveRepositoryPath('x/y'),
      isRunRequested: true,
    });
    expect(listOracleYears(options)).toEqual([2026, 2027]);
  });

  test('--compare-fingerprints seul (ou avec --output) : pas d’exécution ; avec --from : exécution', () => {
    const compareOnly = readOracleCommandOptions(
      ['--compare-fingerprints', 'a.json', '--output', 'o'],
      DEFAULTS,
    );
    expect(compareOnly.isRunRequested).toBe(false);
    expect(compareOnly.compareFingerprintsPath).toBe(resolveRepositoryPath('a.json'));
    const withRun = readOracleCommandOptions(
      ['--compare-fingerprints', 'a.json', '--from', '2026'],
      DEFAULTS,
    );
    expect(withRun.isRunRequested).toBe(true);
  });

  test('--ordinary seul lance l’oracle, sans les propres', () => {
    const options = readOracleCommandOptions(['--ordinary', '--compare-fingerprints', 'a.json'], DEFAULTS);
    expect(options).toMatchObject({
      shouldIncludePropers: false,
      shouldIncludeOrdinary: true,
      isForced: false,
      isRunRequested: true,
    });
  });

  test('argument inconnu, sans valeur, hors bornes, --from après --to : erreur avec l’usage', () => {
    for (const args of [['--prive'], ['--from'], ['--from', '1500'], ['--jobs', '0'], ['--to', 'x']]) {
      expect(() => readOracleCommandOptions(args, DEFAULTS)).toThrow(/Usage : npm run liturgie:oracle/u);
    }
    expect(() => readOracleCommandOptions(['--from', '2030', '--to', '2020'], DEFAULTS)).toThrow(
      /--from après --to/u,
    );
  });
});

const SHA = `sha256:${'2'.repeat(64)}`;

function createFile(
  platform: string,
  units: Record<string, Record<string, string>>,
  commit = 'c'.repeat(40),
): LineFingerprintsFile {
  const outputs = Object.fromEntries(
    Object.entries(units).map(([name, outputUnits]) => [
      name,
      { kind: 'horas' as const, sha256: SHA, units: outputUnits },
    ]),
  );
  return { schema: 1, platform, divinumOfficiumCommit: commit, outputs };
}

const LABELS = { reference: 'ref.json', candidate: 'ici.json' };

describe('judgeLineFingerprints', () => {
  test('mêmes empreintes : aucun problème', () => {
    const file = createFile('linux-x64', { 'horas-2026.jsonl': { '2026-01-01|horas': 'a'.repeat(16) } });
    const verdict = judgeLineFingerprints(file, { ...file, platform: 'win32-x64' }, LABELS);
    expect(verdict.problemCount).toBe(0);
    expect(verdict.lines).toHaveLength(1);
    expect(verdict.lines[0]).toMatch(/1 sortie\(s\) comparée\(s\), 0 jour\(s\) différent\(s\)/u);
  });

  test('jour différent et sortie d’un seul côté : un problème chacun, signalés', () => {
    const reference = createFile('linux-x64', {
      'horas-2026.jsonl': { '2026-01-01|horas': 'a'.repeat(16) },
      'horas-2027.jsonl': {},
    });
    const candidate = createFile('win32-x64', {
      'horas-2026.jsonl': { '2026-01-01|horas': 'b'.repeat(16) },
      'horas-2025.jsonl': {},
    });
    const verdict = judgeLineFingerprints(reference, candidate, LABELS);
    expect(verdict.problemCount).toBe(3);
    expect(verdict.lines.slice(1)).toEqual([
      '  Attention, seulement dans la référence (non comparée) : horas-2027.jsonl',
      '  Attention, seulement ici (non comparée) : horas-2025.jsonl',
      '  2026-01-01 : 2026-01-01|horas',
    ]);
  });

  test('commits différents, ou aucune sortie commune : comparaison impossible', () => {
    const reference = createFile('linux-x64', { 'horas-2026.jsonl': {} });
    const otherCommit = createFile('win32-x64', { 'horas-2026.jsonl': {} }, 'd'.repeat(40));
    expect(() => judgeLineFingerprints(reference, otherCommit, LABELS)).toThrow(/deux commits/u);
    const disjoint = createFile('win32-x64', { 'horas-2027.jsonl': {} });
    expect(() => judgeLineFingerprints(reference, disjoint, LABELS)).toThrow(/Aucune sortie commune/u);
    const empty = createFile('win32-x64', {});
    expect(() => judgeLineFingerprints(createFile('linux-x64', {}), empty, LABELS)).toThrow(/Aucune sortie/u);
  });

  test('code de sortie : 0 sans problème, 1 sinon', () => {
    expect(chooseOracleExitCode(0)).toBe(ORACLE_EXIT_CODES.success);
    expect(chooseOracleExitCode(2)).toBe(ORACLE_EXIT_CODES.problem);
    expect(ORACLE_EXIT_CODES).toEqual({ success: 0, problem: 1, impossible: 2 });
  });
});

// Chaque test lance Node jusqu'à quatre fois (environ 0,7 s chacun, plus sous la charge de la suite
// entière) : 5 s ne suffisaient plus quand les autres tests du paquet tournaient en parallèle (lot P12).
describe('commande npm run liturgie:oracle, codes de sortie (sans Perl)', { timeout: 30_000 }, () => {
  const COMMAND = fileURLToPath(new URL('../../src/run-liturgy-oracle.ts', import.meta.url));
  let directory = '';
  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'vigilia-oracle-command-'));
  });
  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  function runCommand(args: string[]): { status: number | null; output: string } {
    const result = spawnSync(
      process.execPath,
      ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', COMMAND, ...args],
      { encoding: 'utf8', windowsHide: true },
    );
    return { status: result.status, output: `${result.stdout}${result.stderr}` };
  }

  function compare(reference: LineFingerprintsFile, candidate: LineFingerprintsFile) {
    writeLineFingerprints(join(directory, 'reference.json'), reference);
    writeLineFingerprints(join(directory, 'oracle-line-fingerprints.json'), candidate);
    return runCommand(['--compare-fingerprints', join(directory, 'reference.json'), '--output', directory]);
  }

  const units = { 'horas-2026.jsonl': { '2026-01-01|horas': 'a'.repeat(16) } };

  test('0 : empreintes égales', () => {
    const result = compare(createFile('linux-x64', units), createFile('win32-x64', units));
    expect(result.output).toMatch(/0 jour\(s\) différent\(s\)/u);
    expect(result.status).toBe(0);
  });

  test('1 : un jour diffère, ou une sortie n’est que d’un côté', () => {
    const changed = { 'horas-2026.jsonl': { '2026-01-01|horas': 'b'.repeat(16) } };
    expect(compare(createFile('linux-x64', units), createFile('win32-x64', changed)).status).toBe(1);
    const extra = { ...units, 'horas-2027.jsonl': {} };
    const oneSided = compare(createFile('linux-x64', units), createFile('win32-x64', extra));
    expect(oneSided.output).toMatch(/Attention, seulement ici/u);
    expect(oneSided.status).toBe(1);
  });

  test('2 : commits différents, rien de commun, fichier absent, option inconnue', () => {
    const otherCommit = createFile('win32-x64', units, 'd'.repeat(40));
    expect(compare(createFile('linux-x64', units), otherCommit).status).toBe(2);
    const disjoint = createFile('win32-x64', { 'horas-2027.jsonl': {} });
    expect(compare(createFile('linux-x64', units), disjoint).status).toBe(2);
    const absent = runCommand([
      '--compare-fingerprints',
      join(directory, 'absent.json'),
      '--output',
      directory,
    ]);
    expect(absent.status).toBe(2);
    expect(runCommand(['--prive']).status).toBe(2);
  });
});
