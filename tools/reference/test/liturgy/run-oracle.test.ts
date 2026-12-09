// Lanceur de l'oracle sans Perl : calculs, arguments, diagnostics, découpe des lignes, cache.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { computeSha256Label } from '../../src/liturgy/oracle-fingerprints.ts';
import { buildOracleManifest, type OracleCacheKey } from '../../src/liturgy/oracle-manifest.ts';
import {
  ZERO_DIAGNOSTICS,
  buildOracleJobArguments,
  buildPerlEnvironment,
  createLineSplitter,
  describeOracleJobFileName,
  listOracleJobs,
  listOutputProblems,
  parseOracleDiagnostics,
  prepareOutputDirectory,
  runOracleJobs,
  selectManifestDiagnostics,
  writeTemporalSubstitutions,
  type OracleRunContext,
} from '../../src/liturgy/run-oracle.ts';

const SCRIPTS = { liturgyOracle: 'liturgy-oracle.pl', transferTables: 'transfer-tables.pl' };

describe('listOracleJobs et arguments', () => {
  test('tables de transfert d’abord, puis propres, office et messe par année', () => {
    const jobs = listOracleJobs([2026, 2027], true);
    expect(jobs.map(describeOracleJobFileName)).toEqual([
      'transfer-tables.json',
      'propers-2026.jsonl',
      'horas-2026.jsonl',
      'missa-2026.jsonl',
      'propers-2027.jsonl',
      'horas-2027.jsonl',
      'missa-2027.jsonl',
    ]);
    expect(listOracleJobs([2026], false).map((job) => job.kind)).toEqual([
      'transfer-tables',
      'horas',
      'missa',
    ]);
  });

  test('une année entière par processus ; les propres passent par le domaine missa', () => {
    expect(buildOracleJobArguments({ kind: 'horas', year: 2026 }, SCRIPTS)).toEqual([
      'liturgy-oracle.pl',
      '--domain',
      'horas',
      '--from',
      '2026-01-01',
      '--to',
      '2026-12-31',
    ]);
    expect(buildOracleJobArguments({ kind: 'propers', year: 2026 }, SCRIPTS).slice(1, 3)).toEqual([
      '--domain',
      'missa',
    ]);
    expect(buildOracleJobArguments({ kind: 'propers', year: 2026 }, SCRIPTS).at(-1)).toBe('--propers');
    expect(buildOracleJobArguments({ kind: 'transfer-tables', year: null }, SCRIPTS)).toEqual([
      'transfer-tables.pl',
    ]);
  });

  test('graine des hachages fixée, le reste de l’environnement gardé', () => {
    const environment = buildPerlEnvironment({ PATH: 'x', PERL_HASH_SEED: '7' });
    expect(environment).toEqual({ PATH: 'x', PERL_HASH_SEED: '0', PERL_PERTURB_KEYS: '0' });
  });
});

describe('diagnostics', () => {
  const STDERR = [
    'diagnostic\tdomain\thoras',
    'diagnostic\tperl-version\tv5.38.2',
    'diagnostic\tunits\t365',
    'diagnostic\tseconds\t13.9',
    'diagnostic\twarning\t2\tUse of uninitialized value',
    'Un message de Perl',
    '',
  ].join('\n');

  test('nombres, textes, avertissements et lignes inattendues séparés', () => {
    expect(parseOracleDiagnostics(STDERR)).toEqual({
      numbers: { units: 365, seconds: 13.9 },
      texts: { domain: 'horas', 'perl-version': 'v5.38.2' },
      warnings: ['2\tUse of uninitialized value'],
      otherLines: ['Un message de Perl'],
    });
  });

  test('au manifeste : sans la durée, avec le nombre de lignes inattendues, noms triés', () => {
    expect(selectManifestDiagnostics(parseOracleDiagnostics(STDERR))).toEqual({
      'unexpected-stderr-lines': 1,
      units: 365,
    });
  });

  test('sortie annuelle : chaque diagnostic attendu à 0, unités annoncées = lignes', () => {
    const diagnostics = Object.fromEntries([...ZERO_DIAGNOSTICS.map((name) => [name, 0]), ['units', 365]]);
    const output = {
      kind: 'horas' as const,
      year: 2026,
      sha256: `sha256:${'0'.repeat(64)}`,
      unitCount: 365,
      diagnostics,
    };
    expect(listOutputProblems('horas-2026.jsonl', output)).toEqual([]);
    const faulty = {
      ...output,
      unitCount: 364,
      diagnostics: { ...diagnostics, 'transfered-tempora-return': 2 },
    };
    delete faulty.diagnostics['warning-count'];
    expect(listOutputProblems('horas-2026.jsonl', faulty)).toEqual([
      'horas-2026.jsonl : transfered-tempora-return = 2 (0 attendu).',
      'horas-2026.jsonl : warning-count = absent (0 attendu).',
      'horas-2026.jsonl : 365 unités annoncées, 364 lignes.',
    ]);
  });

  test('tables de transfert : 70 attendues, sans avertissement', () => {
    const output = {
      kind: 'transfer-tables' as const,
      year: null,
      sha256: `sha256:${'0'.repeat(64)}`,
      unitCount: 70,
      diagnostics: { 'warning-count': 0 },
    };
    expect(listOutputProblems('transfer-tables.json', output)).toEqual([]);
    expect(listOutputProblems('transfer-tables.json', { ...output, unitCount: 69 })).toEqual([
      'transfer-tables.json : 69 tables, 70 attendues.',
    ]);
  });
});

describe('createLineSplitter', () => {
  test('lignes recollées entre deux morceaux, caractère de plusieurs octets coupé compris', () => {
    const lines: string[] = [];
    const splitter = createLineSplitter((line) => lines.push(line));
    const bytes = Buffer.from('{"a":"é"}\n{"b":2}\n{"c":3}', 'utf8');
    const cut = bytes.indexOf(0xa9);
    splitter.push(bytes.subarray(0, cut));
    splitter.push(bytes.subarray(cut));
    expect(lines).toEqual(['{"a":"é"}', '{"b":2}']);
    splitter.flush();
    expect(lines).toEqual(['{"a":"é"}', '{"b":2}', '{"c":3}']);
  });
});

describe('cache et sorties sans Perl', () => {
  let directory = '';
  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'vigilia-oracle-'));
  });
  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  const cacheKey: OracleCacheKey = {
    divinumOfficiumCommit: 'c'.repeat(40),
    scripts: {},
    perlVersion: 'v5.38.2',
    platform: 'win32-x64',
  };

  function createContext(previousManifest: OracleRunContext['previousManifest']): OracleRunContext {
    return {
      perlExecutable: join(directory, 'perl-absent'),
      scripts: SCRIPTS,
      cacheDirectory: directory,
      outputDirectory: directory,
      cacheKey,
      previousManifest,
      log: () => undefined,
    };
  }

  test('sortie reprise du manifeste : Perl n’est pas lancé', async () => {
    writeFileSync(join(directory, 'horas-2026.jsonl'), '{}\n');
    const output = {
      kind: 'horas' as const,
      year: 2026,
      sha256: computeSha256Label('{}\n'),
      unitCount: 1,
      diagnostics: {},
    };
    const manifest = buildOracleManifest(cacheKey, null, new Map([['horas-2026.jsonl', output]]));
    const result = await runOracleJobs([{ kind: 'horas', year: 2026 }], 4, createContext(manifest));
    expect(result).toEqual({
      outcomes: [{ fileName: 'horas-2026.jsonl', output, isReused: true, durationMs: 0 }],
      failures: [],
    });
  });

  test('Perl introuvable : échec noté, les autres calculs continuent', async () => {
    writeFileSync(join(directory, 'horas-2026.jsonl'), '{}\n');
    const output = {
      kind: 'horas' as const,
      year: 2026,
      sha256: computeSha256Label('{}\n'),
      unitCount: 1,
      diagnostics: {},
    };
    const manifest = buildOracleManifest(cacheKey, null, new Map([['horas-2026.jsonl', output]]));
    const jobs = [
      { kind: 'missa' as const, year: 2026 },
      { kind: 'horas' as const, year: 2026 },
    ];
    const result = await runOracleJobs(jobs, 1, createContext(manifest));
    expect(result.outcomes.map((outcome) => outcome.fileName)).toEqual(['horas-2026.jsonl']);
    expect(result.failures.map((failure) => failure.fileName)).toEqual(['missa-2026.jsonl']);
    expect(String(result.failures[0]?.error)).toMatch(/Impossible de lancer Perl/u);
  });

  test('substitutions du temporal : écrites, puis reprises du manifeste', () => {
    const source = join(directory, 'web', 'www', 'Tabulae', 'Tempora');
    mkdirSync(source, { recursive: true });
    writeFileSync(join(source, 'Generale.txt'), 'Tempora/Fict1-0=Tempora/Fict1-0r;;1960\r\n');
    const written = writeTemporalSubstitutions(createContext(null));
    expect(written.isReused).toBe(false);
    expect(written.output).toMatchObject({ kind: 'temporal-substitutions', unitCount: 1 });
    const content = readFileSync(join(directory, 'temporal-substitutions-1960.json'), 'utf8');
    expect(written.output.sha256).toBe(computeSha256Label(content));
    const manifest = buildOracleManifest(cacheKey, null, new Map([[written.fileName, written.output]]));
    expect(writeTemporalSubstitutions(createContext(manifest)).isReused).toBe(true);
  });

  test('fichiers « .partial » d’une exécution interrompue ôtés', () => {
    writeFileSync(join(directory, 'horas-2026.jsonl.partial'), 'x');
    prepareOutputDirectory(directory, ['horas-2026.jsonl']);
    expect(() => readFileSync(join(directory, 'horas-2026.jsonl.partial'))).toThrow();
  });
});
