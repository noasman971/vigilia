// Lanceur de l'oracle sans Perl : calculs, arguments, diagnostics, découpe des lignes, cache, et
// runPerlToFile avec Node dans le rôle de Perl (process.execPath -e …).
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { computeSha256Label } from '../../src/liturgy/oracle-fingerprints.ts';
import { buildOracleManifest, type OracleCacheKey } from '../../src/liturgy/oracle-manifest.ts';
import {
  ORDINARY_ZERO_DIAGNOSTICS,
  TRANSFER_TABLES_ZERO_DIAGNOSTICS,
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
  runPerlToFile,
  selectManifestDiagnostics,
  writeTemporalSubstitutions,
  type OracleRunContext,
} from '../../src/liturgy/run-oracle.ts';

const SCRIPTS = { liturgyOracle: 'liturgy-oracle.pl', transferTables: 'transfer-tables.pl' };

describe('listOracleJobs et arguments', () => {
  test('tables de transfert d’abord, puis propres, office et messe par année', () => {
    const jobs = listOracleJobs([2026, 2027], { shouldIncludePropers: true, shouldIncludeOrdinary: false });
    expect(jobs.map(describeOracleJobFileName)).toEqual([
      'transfer-tables.json',
      'propers-2026.jsonl',
      'horas-2026.jsonl',
      'missa-2026.jsonl',
      'propers-2027.jsonl',
      'horas-2027.jsonl',
      'missa-2027.jsonl',
    ]);
    const listKinds = (shouldIncludePropers: boolean, shouldIncludeOrdinary: boolean) =>
      listOracleJobs([2026], { shouldIncludePropers, shouldIncludeOrdinary }).map((job) => job.kind);
    expect(listKinds(false, false)).toEqual(['transfer-tables', 'horas', 'missa']);
    expect(listKinds(false, true)).toEqual(['transfer-tables', 'ordinary', 'horas', 'missa']);
    expect(listKinds(true, true)).toEqual(['transfer-tables', 'ordinary', 'propers', 'horas', 'missa']);
  });

  test('ordinaire : son propre processus, domaine missa, jamais avec les propres ni le texte final', () => {
    const args = buildOracleJobArguments({ kind: 'ordinary', year: 2026 }, SCRIPTS);
    expect(args.slice(1, 3)).toEqual(['--domain', 'missa']);
    expect(args.filter((argument) => /^--(?:propers|ordinary|final-text)$/u.test(argument))).toEqual([
      '--ordinary',
    ]);
  });

  test('ordinaire : un appel sans prière de ce nom est un problème', () => {
    const diagnostics = Object.fromEntries(ORDINARY_ZERO_DIAGNOSTICS.map((name) => [name, 0]));
    const output = { kind: 'ordinary' as const, year: 2026, sha256: computeSha256Label(''), unitCount: 2 };
    const list = (changes: Record<string, number>) =>
      listOutputProblems('ordinary-2026.jsonl', {
        ...output,
        diagnostics: { ...diagnostics, units: 2, ...changes },
      });
    expect(list({})).toEqual([]);
    expect(list({ 'unknown-calls': 1 })).toEqual(['ordinary-2026.jsonl : unknown-calls = 1 (0 attendu).']);
    expect(list({ units: 3 })).toEqual(['ordinary-2026.jsonl : 3 unités annoncées, 2 lignes.']);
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

  test('tables de transfert : 70 attendues, sans avertissement ni ligne inattendue', () => {
    expect(TRANSFER_TABLES_ZERO_DIAGNOSTICS).toEqual(['unexpected-stderr-lines', 'warning-count']);
    const output = {
      kind: 'transfer-tables' as const,
      year: null,
      sha256: `sha256:${'0'.repeat(64)}`,
      unitCount: 70,
      diagnostics: { 'unexpected-stderr-lines': 0, 'warning-count': 0 },
    };
    expect(listOutputProblems('transfer-tables.json', output)).toEqual([]);
    expect(listOutputProblems('transfer-tables.json', { ...output, unitCount: 69 })).toEqual([
      'transfer-tables.json : 69 tables, 70 attendues.',
    ]);
    const noisy = { ...output, diagnostics: { 'unexpected-stderr-lines': 2, 'warning-count': 0 } };
    expect(listOutputProblems('transfer-tables.json', noisy)).toEqual([
      'transfer-tables.json : unexpected-stderr-lines = 2 (0 attendu).',
    ]);
    const silent = { ...output, diagnostics: { 'warning-count': 0 } };
    expect(listOutputProblems('transfer-tables.json', silent)).toEqual([
      'transfer-tables.json : unexpected-stderr-lines = absent (0 attendu).',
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
    sparseCheckoutPatterns: null,
    scripts: {},
    perlVersion: 'v5.38.2',
    platform: 'win32-x64',
  };

  function createContext(
    previousManifest: OracleRunContext['previousManifest'],
    isForced = false,
  ): OracleRunContext {
    return {
      perlExecutable: join(directory, 'perl-absent'),
      scripts: SCRIPTS,
      cacheDirectory: directory,
      outputDirectory: directory,
      cacheKey,
      previousManifest,
      isForced,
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

  test('--force : la sortie notée au manifeste est recalculée (ici, Perl absent : échec)', async () => {
    writeFileSync(join(directory, 'horas-2026.jsonl'), '{}\n');
    const output = {
      kind: 'horas' as const,
      year: 2026,
      sha256: computeSha256Label('{}\n'),
      unitCount: 1,
      diagnostics: {},
    };
    const manifest = buildOracleManifest(cacheKey, null, new Map([['horas-2026.jsonl', output]]));
    const result = await runOracleJobs([{ kind: 'horas', year: 2026 }], 1, createContext(manifest, true));
    expect(result.outcomes).toEqual([]);
    expect(result.failures.map((failure) => failure.fileName)).toEqual(['horas-2026.jsonl']);
    expect(readFileSync(join(directory, 'horas-2026.jsonl'), 'utf8')).toBe('{}\n');
    expect(existsSync(join(directory, 'horas-2026.jsonl.partial'))).toBe(false);
  });

  test('--force : substitutions du temporal réécrites malgré le manifeste', () => {
    const source = join(directory, 'web', 'www', 'Tabulae', 'Tempora');
    mkdirSync(source, { recursive: true });
    writeFileSync(join(source, 'Generale.txt'), 'Tempora/Fict1-0=Tempora/Fict1-0r;;1960\n');
    const written = writeTemporalSubstitutions(createContext(null));
    const manifest = buildOracleManifest(cacheKey, null, new Map([[written.fileName, written.output]]));
    expect(writeTemporalSubstitutions(createContext(manifest, true)).isReused).toBe(false);
  });

  test('fichiers « .partial » d’une exécution interrompue ôtés', () => {
    writeFileSync(join(directory, 'horas-2026.jsonl.partial'), 'x');
    prepareOutputDirectory(directory, ['horas-2026.jsonl']);
    expect(() => readFileSync(join(directory, 'horas-2026.jsonl.partial'))).toThrow();
  });
});

describe('runPerlToFile (Node dans le rôle de Perl)', () => {
  let directory = '';
  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'vigilia-perl-run-'));
  });
  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  /** Lance un script Node comme s'il était Perl ; lignes refusées quand elles contiennent « refus ». */
  function runScript(script: string, perlExecutable = process.execPath) {
    const seen: string[] = [];
    const run = runPerlToFile({
      perlExecutable,
      args: ['-e', script],
      cwd: directory,
      env: process.env,
      path: join(directory, 'sortie.jsonl'),
      onLine: (line) => {
        if (line.includes('refus')) throw new Error('Ligne refusée.');
        seen.push(line);
      },
    });
    return { run, seen };
  }

  test('code 0 : fichier renommé, plus de « .partial », empreinte et lignes comptées', async () => {
    const { run, seen } = runScript(
      'process.stdout.write(\'{"a":1}\\n{"b":2}\\n\'); console.error(\'diagnostic\\tunits\\t2\')',
    );
    const result = await run;
    expect(result.exitCode).toBe(0);
    expect(result.lineCount).toBe(2);
    expect(seen).toEqual(['{"a":1}', '{"b":2}']);
    expect(result.stderr).toMatch(/^diagnostic\tunits\t2/u);
    const content = readFileSync(join(directory, 'sortie.jsonl'), 'utf8');
    expect(result.sha256).toBe(computeSha256Label(content));
    expect(readdirSync(directory)).toEqual(['sortie.jsonl']);
  });

  test('code non nul : rendu sans exception, aucun fichier gardé', async () => {
    const result = await runScript("process.stdout.write('{}\\n'); process.exitCode = 3").run;
    expect(result.exitCode).toBe(3);
    expect(readdirSync(directory)).toEqual([]);
  });

  test('ligne refusée : le processus est arrêté, l’erreur remonte, aucun fichier gardé', async () => {
    const script =
      "process.stdout.write('{}\\nrefus\\n'); setInterval(() => process.stdout.write('{}\\n'), 20)";
    const startedAt = Date.now();
    await expect(runScript(script).run).rejects.toThrow(/Ligne refusée/u);
    expect(Date.now() - startedAt).toBeLessThan(10_000);
    expect(readdirSync(directory)).toEqual([]);
  });

  test('Perl impossible à lancer : erreur, et le « .partial » déjà créé est ôté', async () => {
    const absent = join(directory, 'absent', 'perl.exe');
    await expect(runScript('', absent).run).rejects.toThrow(/Impossible de lancer Perl/u);
    expect(readdirSync(directory)).toEqual([]);
  });
});
