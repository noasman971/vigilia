// Options de « liturgie:oracle -- --hours » et « liturgie:comparer -- --hours », mois et jours.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import {
  DEFAULT_HOURS_JOBS,
  describeRangeOptions,
  findNextDate,
  listMonthDates,
  listMonths,
  readHoursCompareOptions,
  readHoursOracleOptions,
} from '../../src/liturgy/hours-command.ts';
import {
  DEFAULT_HOURS_OUTPUT_DIRECTORY,
  DEFAULT_HOURS_REPORT_DIRECTORY,
  DEFAULT_LITTLE_OFFICE_OUTPUT_DIRECTORY,
} from '../../src/liturgy/hours-paths.ts';
import { resolveRepositoryPath } from '../../src/paths.ts';

describe('readHoursOracleOptions', () => {
  test('sans plage : l’année courante seulement, quatre processus', () => {
    expect(readHoursOracleOptions(['--hours'], 2026)).toEqual({
      votive: null,
      ranges: [{ first: '2026-01', last: '2026-12' }],
      jobs: 4,
      output: DEFAULT_HOURS_OUTPUT_DIRECTORY,
      isForced: false,
    });
    expect(DEFAULT_HOURS_JOBS).toBe(4);
  });

  test.each([
    [['--from', '2026-10'], { first: '2026-10', last: '2026-10' }],
    [['--to', '2027'], { first: '2027-01', last: '2027-12' }],
    [['--from', '2026-11', '--to', '2027'], { first: '2026-11', last: '2027-12' }],
  ])('%j : une borne seule vaut pour les deux, une année vaut douze mois', (args, range) => {
    expect(readHoursOracleOptions(['--hours', ...args], 2026).ranges).toEqual([range]);
  });

  test('--votive C12 : le Petit Office, ses trois années et son dossier', () => {
    expect(readHoursOracleOptions(['--hours', '--votive', 'C12'], 2026)).toEqual({
      votive: 'C12',
      ranges: [
        { first: '2028-01', last: '2028-12' },
        { first: '2035-01', last: '2035-12' },
        { first: '2038-01', last: '2038-12' },
      ],
      jobs: 4,
      output: DEFAULT_LITTLE_OFFICE_OUTPUT_DIRECTORY,
      isForced: false,
    });
    expect(DEFAULT_LITTLE_OFFICE_OUTPUT_DIRECTORY).not.toBe(DEFAULT_HOURS_OUTPUT_DIRECTORY);
    const args = ['--hours', '--votive', 'C12', '--from', '2035-03', '--output', 'x/y'];
    expect(readHoursOracleOptions(args, 2026)).toMatchObject({
      ranges: [{ first: '2035-03', last: '2035-03' }],
      output: resolveRepositoryPath('x/y'),
    });
  });

  test('--votive sans --hours : refusé, et l’erreur dit pourquoi', () => {
    expect(() => readHoursOracleOptions(['--votive', 'C12'], 2026)).toThrow(/ne va qu'avec --hours/u);
  });

  test('--jobs, --output (depuis la racine du dépôt) et --force', () => {
    const args = ['--hours', '--jobs', '2', '--output', 'x/y', '--force'];
    expect(readHoursOracleOptions(args, 2026)).toMatchObject({
      jobs: 2,
      output: resolveRepositoryPath('x/y'),
      isForced: true,
    });
  });

  test.each([
    [['--from', '2026-13']],
    [['--from', '1582']],
    [['--from', '2027', '--to', '2026']],
    [['--jobs', '0']],
    [['--output']],
    [['--output', '--force']],
    [['--propers']],
    [['--votive']],
    [['--votive', 'C9']],
    [['--votive', 'C12', '--ordinary']],
    [['--votive', 'C12', '--compare-fingerprints', 'x']],
  ])('%j refusé, avec l’usage', (args) => {
    expect(() => readHoursOracleOptions(['--hours', ...args], 2026)).toThrow(
      /Usage : npm run liturgie:oracle/u,
    );
  });
});

describe('readHoursCompareOptions', () => {
  test('par défaut : simple rapport, plage et oracle du calendrier laissés au fichier et au défaut', () => {
    expect(readHoursCompareOptions(['--hours'])).toEqual({
      mode: 'report',
      range: null,
      hoursOracle: DEFAULT_HOURS_OUTPUT_DIRECTORY,
      oracle: null,
      output: DEFAULT_HOURS_REPORT_DIRECTORY,
      base: resolveRepositoryPath('content/build/public.sqlite'),
    });
  });

  test('--check, --update-expected-counts, plage, dossiers et base', () => {
    expect(readHoursCompareOptions(['--hours', '--check']).mode).toBe('check');
    const args = [
      '--hours',
      '--update-expected-counts',
      '--from',
      '2026-02',
      '--hours-oracle',
      'a',
      '--oracle',
      'b',
      '--base',
      'c.sqlite',
    ];
    expect(readHoursCompareOptions(args)).toMatchObject({
      mode: 'update-expected-counts',
      range: { first: '2026-02', last: '2026-02' },
      hoursOracle: resolveRepositoryPath('a'),
      oracle: resolveRepositoryPath('b'),
      base: resolveRepositoryPath('c.sqlite'),
    });
  });

  test.each([
    [['--check', '--update-expected-counts']],
    [['--check', '--from', '2026']],
    [['--decision', 'a=b']],
  ])('%j refusé, avec l’usage', (args) => {
    expect(() => readHoursCompareOptions(['--hours', ...args])).toThrow(/Usage : npm run liturgie:comparer/u);
  });
});

describe('mois et jours', () => {
  test('listMonths passe l’année', () => {
    expect(listMonths({ first: '2026-11', last: '2027-02' })).toEqual([
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
    ]);
  });

  test('listMonthDates : février d’une année commune et d’une bissextile', () => {
    expect(listMonthDates('2026-02')).toHaveLength(28);
    expect(listMonthDates('2028-02').at(-1)).toBe('2028-02-29');
    expect(listMonthDates('2026-12')[0]).toBe('2026-12-01');
  });

  test('findNextDate : fin de mois, d’année, et 29 février', () => {
    expect(['2026-10-31', '2026-12-31', '2028-02-28', '2028-02-29'].map(findNextDate)).toEqual([
      '2026-11-01',
      '2027-01-01',
      '2028-02-29',
      '2028-03-01',
    ]);
  });

  test('describeRangeOptions se relit', () => {
    for (const range of [
      { first: '2026-01', last: '2027-12' },
      { first: '2026-03', last: '2026-12' },
    ]) {
      const args = describeRangeOptions(range).split(' ');
      expect(readHoursOracleOptions(['--hours', ...args], 2000).ranges).toEqual([range]);
    }
  });
});

describe('points d’entrée', () => {
  function run(script: string, args: readonly string[]): { status: number | null; stderr: string } {
    const path = fileURLToPath(new URL(`../../src/${script}`, import.meta.url));
    const flags = ['--experimental-strip-types', '--disable-warning=ExperimentalWarning'];
    return spawnSync(process.execPath, [...flags, path, ...args], { encoding: 'utf8' });
  }

  // Node charge le moteur en retirant les types : plusieurs secondes sur un poste chargé.
  test('--hours mène à la commande des heures ; sans lui, l’usage d’avant', { timeout: 60_000 }, () => {
    const hours = run('run-liturgy-oracle.ts', ['--hours', '--propers']);
    expect(hours.status).toBe(2);
    expect(hours.stderr).toContain('Usage : npm run liturgie:oracle -- --hours');
    const votive = run('run-liturgy-oracle.ts', ['--votive', 'C12', '--propers']);
    expect(votive.status).toBe(2);
    expect(votive.stderr).toContain('Usage : npm run liturgie:oracle -- --hours');
    const calendar = run('run-liturgy-oracle.ts', ['--inconnu']);
    expect(calendar.status).toBe(2);
    expect(calendar.stderr).toContain('Usage : npm run liturgie:oracle [');
  });

  test('de même pour la comparaison', { timeout: 60_000 }, () => {
    const hours = run('compare-liturgy.ts', ['--hours', '--inconnu']);
    expect(hours.status).toBe(2);
    expect(hours.stderr).toContain('Usage : npm run liturgie:comparer -- --hours');
    const calendar = run('compare-liturgy.ts', ['--inconnu']);
    expect(calendar.status).toBe(2);
    expect(calendar.stderr).not.toContain('--hours-oracle');
  });
});
