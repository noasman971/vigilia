/**
 * Lanceur de l'oracle (ADR 0008, section 8.2) : un processus Perl par (année, sortie), lu en flux par
 * `spawn` (jamais `execFileSync` : la sortie des propres fait environ 3,5 Mo par an), au plus `jobs` à
 * la fois, avec `PERL_HASH_SEED=0` et `PERL_PERTURB_KEYS=0`.
 *
 * Chaque sortie est écrite dans un fichier `.partial`, renommé quand Perl a fini sans erreur, ôté
 * sinon (Perl introuvable compris). Chaque ligne est validée (`oracle-line.ts`) à mesure qu'elle
 * arrive. Une sortie notée au manifeste avec la même clé de cache n'est pas recalculée
 * (`oracle-manifest.ts`), sauf avec `--force`.
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { computeSha256Label } from './oracle-fingerprints.ts';
import { parseOracleLine, parseTransferTables, type OracleOutputKind } from './oracle-line.ts';
import { createOrdinaryLineReader } from './ordinary-output.ts';
import {
  findReusableOutput,
  type OracleCacheKey,
  type OracleManifest,
  type OracleManifestOutput,
} from './oracle-manifest.ts';
import {
  describeOracleOutputFileName,
  TEMPORAL_SUBSTITUTIONS_FILE_NAME,
  TRANSFER_TABLES_FILE_NAME,
} from './oracle-paths.ts';
import { readTemporalSubstitutions1960 } from './temporal-substitutions-1960.ts';

/** Un calcul Perl : une sortie annuelle, ou les tables de transfert. */
export type OracleJob = { kind: OracleOutputKind; year: number } | { kind: 'transfer-tables'; year: null };

/** Diagnostics qui doivent valoir 0 dans une sortie annuelle (ADR 0008, sections 8.1 et 8.9). */
export const ZERO_DIAGNOSTICS = [
  'error-units',
  'transfered-tempora-return',
  'unexpected-stderr-lines',
  'unknown-commemoration-sources',
  'unknown-communicantes-keys',
  'unknown-dismissals',
  'unknown-preface-keys',
  'warning-count',
] as const;

/** Diagnostics à 0 de la sortie `ordinary` : les mêmes, et les appels sans prière de ce nom. */
export const ORDINARY_ZERO_DIAGNOSTICS = [...ZERO_DIAGNOSTICS, 'unknown-calls'] as const;

/** Nombre de tables de transfert : 35 dates de Pâques, année bissextile ou non. */
export const EXPECTED_TRANSFER_TABLE_COUNT = 70;

/** Sorties demandées en plus de l'office et de la messe. */
export type OracleExtraOutputs = { shouldIncludePropers: boolean; shouldIncludeOrdinary: boolean };

/**
 * Calculs d'une exécution : les tables de transfert, puis, pour chaque année, l'ordinaire et les propres
 * (les plus longs), l'office et la messe.
 * @param years Années civiles, dans l'ordre voulu.
 * @param extra Calculer aussi les propres, l'ordinaire.
 */
export function listOracleJobs(years: readonly number[], extra: OracleExtraOutputs): OracleJob[] {
  const kinds: OracleOutputKind[] = [
    ...(extra.shouldIncludeOrdinary ? (['ordinary'] as const) : []),
    ...(extra.shouldIncludePropers ? (['propers'] as const) : []),
    'horas',
    'missa',
  ];
  return [
    { kind: 'transfer-tables', year: null },
    ...years.flatMap((year) => kinds.map((kind): OracleJob => ({ kind, year }))),
  ];
}

/**
 * Nom du fichier écrit par un calcul.
 * @param job Calcul.
 */
export function describeOracleJobFileName(job: OracleJob): string {
  return job.kind === 'transfer-tables'
    ? TRANSFER_TABLES_FILE_NAME
    : describeOracleOutputFileName(job.kind, job.year);
}

/** Scripts Perl lancés. */
export type OracleScripts = { liturgyOracle: string; transferTables: string };

/**
 * Arguments de Perl pour un calcul : script, puis options.
 * @param job Calcul.
 * @param scripts Chemins des scripts.
 */
export function buildOracleJobArguments(job: OracleJob, scripts: OracleScripts): string[] {
  if (job.kind === 'transfer-tables') return [scripts.transferTables];
  const domain = job.kind === 'horas' ? 'horas' : 'missa';
  const range = ['--from', `${job.year}-01-01`, '--to', `${job.year}-12-31`];
  return [
    scripts.liturgyOracle,
    '--domain',
    domain,
    ...range,
    ...(job.kind === 'propers' || job.kind === 'ordinary' ? [`--${job.kind}`] : []),
  ];
}

/**
 * Environnement de Perl : celui du processus, avec l'ordre des hachages fixé (ADR 0008, section 8.2).
 * @param base Environnement de départ.
 */
export function buildPerlEnvironment(base: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return { ...base, PERL_HASH_SEED: '0', PERL_PERTURB_KEYS: '0' };
}

/** Diagnostics lus sur la sortie d'erreur d'un script. */
export type OracleDiagnostics = {
  /** Nom → nombre (`units`, `warning-count`…). */
  numbers: Record<string, number>;
  /** Nom → texte (`domain`, `perl-version`…). */
  texts: Record<string, string>;
  /** Avertissements de Perl les plus fréquents (« nombre TAB message »). */
  warnings: string[];
  /** Lignes qui ne sont pas des diagnostics (messages de Perl). */
  otherLines: string[];
};

/**
 * Lit les lignes `diagnostic TAB nom TAB valeur` de la sortie d'erreur.
 * @param stderr Sortie d'erreur complète.
 */
export function parseOracleDiagnostics(stderr: string): OracleDiagnostics {
  const diagnostics: OracleDiagnostics = { numbers: {}, texts: {}, warnings: [], otherLines: [] };
  for (const line of stderr.split(/\r?\n/u)) {
    if (line.trim() === '') continue;
    const [marker, name, ...rest] = line.split('\t');
    const value = rest.join('\t');
    if (marker !== 'diagnostic' || name === undefined || name === '' || rest.length === 0) {
      diagnostics.otherLines.push(line);
    } else if (name === 'warning') diagnostics.warnings.push(value);
    else if (/^-?\d+(?:\.\d+)?$/u.test(value)) diagnostics.numbers[name] = Number(value);
    else diagnostics.texts[name] = value;
  }
  return diagnostics;
}

/**
 * Diagnostics notés au manifeste : les nombres, sans la durée (le manifeste ne doit dépendre que des
 * entrées), plus le nombre de lignes inattendues.
 * @param diagnostics Diagnostics lus.
 */
export function selectManifestDiagnostics(diagnostics: OracleDiagnostics): Record<string, number> {
  const entries = Object.entries(diagnostics.numbers).filter(([name]) => name !== 'seconds');
  entries.push(['unexpected-stderr-lines', diagnostics.otherLines.length]);
  return Object.fromEntries(entries.sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0)));
}

/** Diagnostics qui doivent valoir 0 pour les tables de transfert. */
export const TRANSFER_TABLES_ZERO_DIAGNOSTICS = ['unexpected-stderr-lines', 'warning-count'] as const;

/** Diagnostics attendus à 0 et absents ou non nuls, une phrase chacun. */
function listNonZeroDiagnostics(
  fileName: string,
  diagnostics: Record<string, number>,
  names: readonly string[],
): string[] {
  return names
    .filter((name) => diagnostics[name] !== 0)
    .map((name) => `${fileName} : ${name} = ${diagnostics[name] ?? 'absent'} (0 attendu).`);
}

/**
 * Problèmes d'une sortie : diagnostic non nul, nombre d'unités qui ne correspond pas.
 * @param fileName Nom de la sortie.
 * @param output Sortie notée au manifeste.
 * @returns Une phrase par problème (vide : rien à signaler).
 */
export function listOutputProblems(fileName: string, output: OracleManifestOutput): string[] {
  const { diagnostics } = output;
  if (output.kind === 'temporal-substitutions') return [];
  if (output.kind === 'transfer-tables') {
    return [
      ...(output.unitCount === EXPECTED_TRANSFER_TABLE_COUNT
        ? []
        : [`${fileName} : ${output.unitCount} tables, ${EXPECTED_TRANSFER_TABLE_COUNT} attendues.`]),
      ...listNonZeroDiagnostics(fileName, diagnostics, TRANSFER_TABLES_ZERO_DIAGNOSTICS),
    ];
  }
  const zeroDiagnostics = output.kind === 'ordinary' ? ORDINARY_ZERO_DIAGNOSTICS : ZERO_DIAGNOSTICS;
  const problems = listNonZeroDiagnostics(fileName, diagnostics, zeroDiagnostics);
  if (diagnostics.units !== output.unitCount) {
    problems.push(
      `${fileName} : ${diagnostics.units ?? 'absent'} unités annoncées, ${output.unitCount} lignes.`,
    );
  }
  return problems;
}

/** Ce que rend un passage de Perl écrit dans un fichier. */
export type PerlFileRun = {
  exitCode: number | null;
  stderr: string;
  sha256: string;
  lineCount: number;
  durationMs: number;
};

/** Options de `runPerlToFile`. */
export type PerlFileRunOptions = {
  perlExecutable: string;
  args: string[];
  /** Racine de la copie de Divinum Officium : dossier courant de Perl. */
  cwd: string;
  env: NodeJS.ProcessEnv;
  /** Fichier écrit (d'abord sous le nom `<path>.partial`). */
  path: string;
  /** Appelée pour chaque ligne complète (sans « \n ») ; une exception arrête Perl. */
  onLine: (line: string) => void;
};

/**
 * Coupe un flux d'octets en lignes UTF-8 (un caractère n'est jamais coupé : « \n » est un octet seul).
 * @param onLine Appelée pour chaque ligne complète.
 * @returns `push` pour chaque morceau, `flush` à la fin (dernière ligne sans « \n »).
 */
export function createLineSplitter(onLine: (line: string) => void): {
  push: (chunk: Buffer) => void;
  flush: () => void;
} {
  let pending = Buffer.alloc(0);
  return {
    push(chunk) {
      let buffer = pending.length > 0 ? Buffer.concat([pending, chunk]) : chunk;
      let newline = buffer.indexOf(0x0a);
      while (newline >= 0) {
        onLine(buffer.subarray(0, newline).toString('utf8'));
        buffer = buffer.subarray(newline + 1);
        newline = buffer.indexOf(0x0a);
      }
      pending = Buffer.from(buffer);
    },
    flush() {
      if (pending.length > 0) onLine(pending.toString('utf8'));
      pending = Buffer.alloc(0);
    },
  };
}

/**
 * Envoie la sortie standard d'un processus dans un fichier, en respectant la pression du disque. Une
 * erreur d'écriture arrête le processus.
 * @param child Processus lancé.
 * @param path Fichier écrit.
 * @param onChunk Appelée pour chaque morceau, avant l'écriture.
 * @returns Une promesse tenue quand le fichier est fermé (descripteur rendu).
 */
function pipeStdoutToFile(
  child: ChildProcess,
  path: string,
  onChunk: (chunk: Buffer) => void,
): Promise<void> {
  const file = createWriteStream(path);
  const stdout = child.stdout;
  if (stdout === null) throw new Error('Sortie standard de Perl indisponible.');
  stdout.on('data', (chunk: Buffer) => {
    onChunk(chunk);
    if (!file.write(chunk)) {
      stdout.pause();
      file.once('drain', () => stdout.resume());
    }
  });
  return new Promise((resolvePromise, rejectPromise) => {
    stdout.on('end', () => file.end());
    file.on('close', () => resolvePromise());
    file.on('error', (error) => {
      child.kill();
      rejectPromise(error);
    });
  });
}

/** Attend la fin d'un processus ; rejette s'il ne peut pas être lancé. */
function waitForExit(child: ChildProcess, perlExecutable: string): Promise<number | null> {
  return new Promise((resolvePromise, rejectPromise) => {
    child.on('error', (error) =>
      rejectPromise(new Error(`Impossible de lancer Perl (${perlExecutable}) : ${error.message}`)),
    );
    child.on('close', (exitCode) => resolvePromise(exitCode));
  });
}

/** Lecteur de la sortie standard : empreinte, lignes coupées et validées, première erreur gardée. */
function createStdoutConsumer(
  onLine: (line: string) => void,
  stop: () => void,
): { consume: (chunk: Buffer) => void; finish: () => { sha256: string; lineCount: number; error: unknown } } {
  const hash = createHash('sha256');
  let lineCount = 0;
  let error: unknown = null;
  const splitter = createLineSplitter((line) => {
    lineCount++;
    if (error === null) onLine(line);
  });
  const guard = (action: () => void): void => {
    try {
      action();
    } catch (caught) {
      error ??= caught;
      stop();
    }
  };
  return {
    consume: (chunk) => {
      hash.update(chunk);
      guard(() => splitter.push(chunk));
    },
    finish: () => {
      guard(() => splitter.flush());
      return { sha256: `sha256:${hash.digest('hex')}`, lineCount, error };
    },
  };
}

/**
 * Lance un script Perl et écrit sa sortie standard dans un fichier, lue en flux.
 * @param options Perl, arguments, dossier, environnement, fichier, traitement des lignes.
 * @returns Code de sortie, sortie d'erreur, empreinte et nombre de lignes, durée. Le fichier n'est
 *   renommé que si Perl rend 0 et que chaque ligne a été acceptée ; le fichier `.partial` est ôté
 *   dans tous les autres cas, exception comprise.
 * @throws Error si Perl ne peut pas être lancé, si l'écriture échoue, ou si `onLine` refuse une ligne
 *   (Perl est alors arrêté).
 */
export async function runPerlToFile(options: PerlFileRunOptions): Promise<PerlFileRun> {
  const startedAt = Date.now();
  const partialPath = `${options.path}.partial`;
  try {
    const child = spawn(options.perlExecutable, options.args, {
      cwd: options.cwd,
      env: options.env,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    const stderrChunks: Buffer[] = [];
    child.stderr?.on('data', (chunk: Buffer) => stderrChunks.push(chunk));
    const consumer = createStdoutConsumer(options.onLine, () => child.kill());
    // allSettled : attendre aussi la fermeture du fichier quand Perl n'a pas pu être lancé.
    const [exit, file] = await Promise.allSettled([
      waitForExit(child, options.perlExecutable),
      pipeStdoutToFile(child, partialPath, consumer.consume),
    ]);
    if (exit.status === 'rejected') throw exit.reason;
    if (file.status === 'rejected') throw file.reason;
    const { sha256, lineCount, error } = consumer.finish();
    if (error !== null) throw error;
    if (exit.value === 0) renameSync(partialPath, options.path);
    const stderr = Buffer.concat(stderrChunks).toString('utf8');
    return { exitCode: exit.value, stderr, sha256, lineCount, durationMs: Date.now() - startedAt };
  } finally {
    rmSync(partialPath, { force: true });
  }
}

/**
 * Lit la version de Perl (`$^V`, par exemple « v5.38.2 »).
 * @param perlExecutable Perl à interroger.
 * @throws Error si Perl ne répond pas.
 */
export function readPerlVersion(perlExecutable: string): string {
  const result = spawnSync(perlExecutable, ['-e', 'print $^V'], { encoding: 'utf8', windowsHide: true });
  if (result.error !== undefined || result.status !== 0 || result.stdout.trim() === '') {
    throw new Error(`Version de Perl illisible (${perlExecutable}).`);
  }
  return result.stdout.trim();
}

/**
 * Plateforme notée au manifeste (`win32-x64`, `linux-x64`…).
 * @param platform Système.
 * @param arch Architecture.
 */
export function describeOraclePlatform(
  platform: string = process.platform,
  arch: string = process.arch,
): string {
  return `${platform}-${arch}`;
}

/** Contexte d'une exécution de l'oracle. */
export type OracleRunContext = {
  perlExecutable: string;
  scripts: OracleScripts;
  /** Racine de la copie de Divinum Officium. */
  cacheDirectory: string;
  outputDirectory: string;
  cacheKey: OracleCacheKey;
  /**
   * Manifeste précédent (`null` : absent). Lu même avec `--force` : les sorties hors de la plage
   * demandée y restent.
   */
  previousManifest: OracleManifest | null;
  /** `--force` : les sorties demandées sont recalculées, même si le manifeste les donne. */
  isForced: boolean;
  log: (message: string) => void;
};

/** Issue d'un calcul. */
export type OracleJobOutcome = {
  fileName: string;
  output: OracleManifestOutput;
  isReused: boolean;
  durationMs: number;
};

/** Les `count` dernières lignes non vides d'une sortie d'erreur. */
function trimTail(stderr: string, count: number): string {
  return stderr
    .split(/\r?\n/u)
    .filter((line) => line.trim() !== '')
    .slice(-count)
    .join('\n');
}

/** Lignes de l'ordinaire : empreintes contrôlées, une unité par messe (les définitions n'en sont pas). */
function createOrdinaryLineHandler(): { onLine: (line: string) => void; finish: () => number } {
  const reader = createOrdinaryLineReader();
  let massCount = 0;
  return {
    onLine: (line) => {
      if (reader.readLine(line) !== null) massCount++;
    },
    finish: () => massCount,
  };
}

/** Traitement des lignes d'un calcul : validation de chaque ligne, ou du JSON des tables à la fin. */
function createLineHandler(job: OracleJob): { onLine: (line: string) => void; finish: () => number } {
  if (job.kind === 'transfer-tables') {
    const parts: string[] = [];
    return {
      onLine: (line) => parts.push(line),
      finish: () => parseTransferTables(parts.join('\n')).tables.length,
    };
  }
  if (job.kind === 'ordinary') return createOrdinaryLineHandler();
  const kind = job.kind;
  let count = 0;
  return {
    onLine: (line) => {
      parseOracleLine(line, kind);
      count++;
    },
    finish: () => count,
  };
}

/** Sortie reprise du manifeste précédent : jamais avec `--force`. */
function findOutputToReuse(context: OracleRunContext, fileName: string): OracleManifestOutput | null {
  if (context.isForced) return null;
  return findReusableOutput(context.previousManifest, context.cacheKey, context.outputDirectory, fileName);
}

/**
 * Exécute un calcul, ou reprend sa sortie si le manifeste précédent la donne pour la même clé (sauf
 * avec `--force`).
 * @param job Calcul.
 * @param context Contexte de l'exécution.
 * @throws Error si Perl échoue ou rend une ligne invalide.
 */
export async function runOracleJob(job: OracleJob, context: OracleRunContext): Promise<OracleJobOutcome> {
  const fileName = describeOracleJobFileName(job);
  const reused = findOutputToReuse(context, fileName);
  if (reused !== null) return { fileName, output: reused, isReused: true, durationMs: 0 };
  const handler = createLineHandler(job);
  const run = await runPerlToFile({
    perlExecutable: context.perlExecutable,
    args: buildOracleJobArguments(job, context.scripts),
    cwd: context.cacheDirectory,
    env: buildPerlEnvironment(process.env),
    path: join(context.outputDirectory, fileName),
    onLine: handler.onLine,
  });
  if (run.exitCode !== 0) {
    throw new Error(`${fileName} : Perl a rendu le code ${run.exitCode}.\n${trimTail(run.stderr, 20)}`);
  }
  const diagnostics = selectManifestDiagnostics(parseOracleDiagnostics(run.stderr));
  const output = {
    kind: job.kind,
    year: job.year,
    sha256: run.sha256,
    unitCount: handler.finish(),
    diagnostics,
  };
  context.log(`${fileName} : ${output.unitCount} unités, ${(run.durationMs / 1000).toFixed(1)} s.`);
  return { fileName, output, isReused: false, durationMs: run.durationMs };
}

/**
 * Écrit les lignes 1960 de `Generale.txt` (calcul en mémoire, sans Perl), sauf si le manifeste
 * précédent les donne pour la même clé.
 * @param context Contexte de l'exécution.
 */
export function writeTemporalSubstitutions(context: OracleRunContext): OracleJobOutcome {
  const fileName = TEMPORAL_SUBSTITUTIONS_FILE_NAME;
  const reused = findOutputToReuse(context, fileName);
  if (reused !== null) return { fileName, output: reused, isReused: true, durationMs: 0 };
  const file = readTemporalSubstitutions1960(context.cacheDirectory, context.cacheKey.divinumOfficiumCommit);
  const content = `${JSON.stringify(file, null, 2)}\n`;
  writeFileSync(join(context.outputDirectory, fileName), content);
  const output: OracleManifestOutput = {
    kind: 'temporal-substitutions',
    year: null,
    sha256: computeSha256Label(content),
    unitCount: file.substitutions.length,
    diagnostics: { excluded: file.excluded.length, substitutions: file.substitutions.length },
  };
  return { fileName, output, isReused: false, durationMs: 0 };
}

/** Résultat d'un lot de calculs : les issues réussies, et les erreurs. */
export type OracleJobsResult = {
  outcomes: OracleJobOutcome[];
  failures: Array<{ fileName: string; error: unknown }>;
};

/**
 * Exécute des calculs, au plus `jobs` à la fois. Une erreur n'arrête pas les autres calculs.
 * @param jobsToRun Calculs, dans l'ordre de lancement.
 * @param jobs Nombre de processus Perl simultanés (au moins 1).
 * @param context Contexte de l'exécution.
 */
export async function runOracleJobs(
  jobsToRun: readonly OracleJob[],
  jobs: number,
  context: OracleRunContext,
): Promise<OracleJobsResult> {
  const result: OracleJobsResult = { outcomes: [], failures: [] };
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < jobsToRun.length) {
      const job = jobsToRun[next++] as OracleJob;
      try {
        result.outcomes.push(await runOracleJob(job, context));
      } catch (error) {
        result.failures.push({ fileName: describeOracleJobFileName(job), error });
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(jobs, jobsToRun.length)) }, worker));
  return result;
}

/**
 * Prépare le dossier des sorties et ôte les fichiers `.partial` d'une exécution interrompue.
 * @param outputDirectory Dossier des sorties.
 * @param fileNames Sorties de l'exécution.
 */
export function prepareOutputDirectory(outputDirectory: string, fileNames: readonly string[]): void {
  mkdirSync(outputDirectory, { recursive: true });
  for (const fileName of fileNames) {
    const partialPath = join(outputDirectory, `${fileName}.partial`);
    if (existsSync(partialPath)) rmSync(partialPath, { force: true });
  }
}
