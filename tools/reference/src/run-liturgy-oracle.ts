// Oracle du calendrier et de la messe : interroge le moteur Perl de Divinum Officium, version
// « Rubrics 1960 - 1960 », jour par jour, au commit épinglé (ADR 0008, sections 8.1, 8.2 et 8.9).
//
// npm run liturgie:oracle -- --from 2020 --to 2050 --propers --ordinary
//
// Avec --hours, un autre oracle, celui des heures de l'office : src/run-hours-oracle.ts (sorties, manifeste et
// options à part ; rien de ce qui suit n'est lancé). Avec --hours --votive C12, celui du Petit Office de la Sainte Vierge.
//
// Sorties dans .cache/reference/liturgy/oracle/ (elles contiennent des textes : jamais versionnées) :
// horas-<année>.jsonl, missa-<année>.jsonl, propers-<année>.jsonl, ordinary-<année>.jsonl,
// transfer-tables.json, temporal-substitutions-1960.json, oracle-manifest.json,
// oracle-line-fingerprints.json.
//
// Codes de sortie (src/liturgy/oracle-command.ts) : 0 tout va bien ; 1 diagnostic non nul, empreintes
// qui diffèrent ou sortie d'un seul côté de la comparaison ; 2 exécution impossible (copie, Perl,
// option, sortie invalide, empreintes de deux commits ou sans sortie commune).
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { existsSync, statSync } from 'node:fs';
import {
  DEFAULT_CONTENT_PATHS,
  describeCacheProblem,
  describeError,
  inspectDivinumOfficiumCache,
  readDivinumOfficiumConfig,
} from '@vigilia/content-builder';
import {
  ORACLE_EXIT_CODES,
  chooseOracleExitCode,
  judgeLineFingerprints,
  listOracleYears,
  readOracleCommandOptions,
  type OracleCommandOptions,
} from './liturgy/oracle-command.ts';
import { HOURS_FLAG, VOTIVE_OPTION } from './liturgy/hours-command.ts';
import {
  buildLineFingerprints,
  readLineFingerprints,
  writeLineFingerprints,
  type FingerprintedOutput,
  type LineFingerprintsFile,
} from './liturgy/oracle-fingerprints.ts';
import { ORACLE_OUTPUT_KINDS, type OracleOutputKind } from './liturgy/oracle-line.ts';
import {
  buildOracleManifest,
  computeOracleCacheKey,
  readOracleManifest,
  readSparseCheckoutPatterns,
  writeOracleManifest,
  type OracleManifest,
} from './liturgy/oracle-manifest.ts';
import {
  DEFAULT_ORACLE_OUTPUT_DIRECTORY,
  LITURGY_ORACLE_SCRIPT_PATH,
  ORACLE_LINE_FINGERPRINTS_FILE_NAME,
  ORACLE_MANIFEST_FILE_NAME,
  TEMPORAL_SUBSTITUTIONS_CODE_PATH,
  TRANSFER_TABLES_SCRIPT_PATH,
} from './liturgy/oracle-paths.ts';
import {
  describeOracleJobFileName,
  describeOraclePlatform,
  listOracleJobs,
  listOutputProblems,
  prepareOutputDirectory,
  readPerlVersion,
  runOracleJobs,
  writeTemporalSubstitutions,
  type OracleJobOutcome,
  type OracleRunContext,
} from './liturgy/run-oracle.ts';
import { describeRepositoryPath } from './paths.ts';
import { locatePerl, PERL_NOT_FOUND_MESSAGE } from './perl-runtime.ts';
import { runHoursOracleCommand } from './run-hours-oracle.ts';

type Options = OracleCommandOptions;

/**
 * Manifeste précédent. Avec `--force`, un manifeste illisible ou invalide est ignoré (signalé) au lieu
 * d'arrêter l'exécution ; un manifeste valide est lu, pour garder les sorties hors de la plage demandée.
 * @param options Options de la ligne de commande.
 */
function readPreviousManifest(options: Options): OracleManifest | null {
  try {
    return readOracleManifest(options.output, ORACLE_MANIFEST_FILE_NAME);
  } catch (error) {
    if (!options.isForced) throw error;
    console.log(`Manifeste précédent ignoré (--force) : ${describeError(error)}`);
    return null;
  }
}

/**
 * Contrôle la copie de Divinum Officium et Perl, puis prépare le contexte de l'exécution.
 * @param options Options de la ligne de commande.
 * @throws Error en français si la copie ou Perl manque.
 */
function prepareRunContext(options: Options): OracleRunContext {
  const config = readDivinumOfficiumConfig(DEFAULT_CONTENT_PATHS.divinumOfficiumConfig);
  const cacheDirectory = DEFAULT_CONTENT_PATHS.divinumOfficiumCache;
  const problem = describeCacheProblem(
    inspectDivinumOfficiumCache(config, cacheDirectory, 'public'),
    config,
    cacheDirectory,
  );
  if (problem !== null) throw new Error(problem);
  const perl = locatePerl();
  if (perl === null) throw new Error(PERL_NOT_FOUND_MESSAGE);
  const scripts = { liturgyOracle: LITURGY_ORACLE_SCRIPT_PATH, transferTables: TRANSFER_TABLES_SCRIPT_PATH };
  const cacheKey = computeOracleCacheKey({
    divinumOfficiumCommit: config.commit,
    sparseCheckoutPatterns: readSparseCheckoutPatterns(cacheDirectory),
    perlVersion: readPerlVersion(perl.executable),
    platform: describeOraclePlatform(),
    scripts: Object.fromEntries(
      [scripts.liturgyOracle, scripts.transferTables, TEMPORAL_SUBSTITUTIONS_CODE_PATH].map((path) => [
        describeRepositoryPath(path),
        path,
      ]),
    ),
  });
  return {
    perlExecutable: perl.executable,
    scripts,
    cacheDirectory,
    outputDirectory: options.output,
    cacheKey,
    previousManifest: readPreviousManifest(options),
    isForced: options.isForced,
    log: (message) => console.log(message),
  };
}

function isAnnualKind(kind: string): kind is OracleOutputKind {
  return ORACLE_OUTPUT_KINDS.some((annualKind) => annualKind === kind);
}

/**
 * Empreintes par unité de toutes les sorties annuelles du manifeste ; écrit le fichier.
 * @param manifest Manifeste écrit.
 * @param outputDirectory Dossier des sorties.
 */
function refreshLineFingerprints(manifest: OracleManifest, outputDirectory: string): LineFingerprintsFile {
  const path = join(outputDirectory, ORACLE_LINE_FINGERPRINTS_FILE_NAME);
  const outputs: FingerprintedOutput[] = Object.entries(manifest.outputs).flatMap(([fileName, output]) =>
    isAnnualKind(output.kind) && existsSync(join(outputDirectory, fileName))
      ? [{ fileName, kind: output.kind, path: join(outputDirectory, fileName), sha256: output.sha256 }]
      : [],
  );
  const file = buildLineFingerprints({
    platform: manifest.cacheKey.platform,
    divinumOfficiumCommit: manifest.cacheKey.divinumOfficiumCommit,
    outputs,
    previous: readLineFingerprints(path),
  });
  writeLineFingerprints(path, file);
  return file;
}

function formatMegabytes(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(1)} Mo`;
}

/** Taille des sorties de l'exécution : jours (office et messe), propres, ordinaire. */
function measureOutputSizes(
  outcomes: readonly OracleJobOutcome[],
  outputDirectory: string,
): { days: number; propers: number; ordinary: number } {
  const sizes = { days: 0, propers: 0, ordinary: 0 };
  for (const { fileName, output } of outcomes) {
    const size = statSync(join(outputDirectory, fileName)).size;
    if (output.kind === 'propers' || output.kind === 'ordinary') sizes[output.kind] += size;
    else if (output.kind === 'horas' || output.kind === 'missa') sizes.days += size;
  }
  return sizes;
}

/** Sorties demandées en plus de l'office et de la messe, pour le résumé. */
function describeExtraOutputs(options: Options): string {
  const names = [
    ...(options.shouldIncludePropers ? ['les propres'] : []),
    ...(options.shouldIncludeOrdinary ? ["l'ordinaire"] : []),
  ];
  return names.length === 0 ? '' : ` avec ${names.join(' et ')}`;
}

function printRunSummary(outcomes: readonly OracleJobOutcome[], options: Options, durationMs: number): void {
  const computed = outcomes.filter((outcome) => !outcome.isReused).length;
  const sizes = measureOutputSizes(outcomes, options.output);
  console.log(
    `Oracle ${options.firstYear}-${options.lastYear}${describeExtraOutputs(options)} : ` +
      `${computed} sortie(s) calculée(s), ${outcomes.length - computed} reprise(s) du cache, ` +
      `${(durationMs / 1000).toFixed(1)} s (${options.jobs} processus).`,
  );
  console.log(
    `Taille : jours ${formatMegabytes(sizes.days)}, propres ${formatMegabytes(sizes.propers)}, ` +
      `ordinaire ${formatMegabytes(sizes.ordinary)}.`,
  );
  for (const { fileName, output } of outcomes.filter((outcome) => outcome.output.year === null)) {
    const details = Object.entries(output.diagnostics)
      .map(([name, value]) => `${name} ${value}`)
      .join(', ');
    console.log(`${fileName} : ${output.unitCount} unités (${details}).`);
  }
  console.log(`Manifeste : ${describeRepositoryPath(join(options.output, ORACLE_MANIFEST_FILE_NAME))}.`);
}

/**
 * Lance l'oracle sur les années demandées, écrit le manifeste et les empreintes par unité.
 * @param options Options de la ligne de commande.
 * @returns Le nombre de problèmes (diagnostics non nuls).
 * @throws Error si une sortie n'a pas pu être produite.
 */
async function runOracle(options: Options): Promise<number> {
  const startedAt = Date.now();
  const context = prepareRunContext(options);
  const jobs = listOracleJobs(listOracleYears(options), options);
  prepareOutputDirectory(options.output, jobs.map(describeOracleJobFileName));
  const result = await runOracleJobs(jobs, options.jobs, context);
  result.outcomes.push(writeTemporalSubstitutions(context));
  const outputs = new Map(result.outcomes.map((outcome) => [outcome.fileName, outcome.output]));
  const manifest = buildOracleManifest(context.cacheKey, context.previousManifest, outputs);
  writeOracleManifest(options.output, ORACLE_MANIFEST_FILE_NAME, manifest);
  if (result.failures.length > 0) {
    const messages = result.failures.map(({ fileName, error }) => `- ${fileName} : ${describeError(error)}`);
    throw new Error(`${result.failures.length} sortie(s) non produite(s) :\n${messages.join('\n')}`);
  }
  refreshLineFingerprints(manifest, options.output);
  printRunSummary(result.outcomes, options, Date.now() - startedAt);
  const problems = result.outcomes.flatMap(({ fileName, output }) => listOutputProblems(fileName, output));
  for (const problem of problems) console.log(`Diagnostic : ${problem}`);
  if (problems.length === 0) console.log('Diagnostics : tous à 0.');
  return problems.length;
}

/**
 * Compare les empreintes par unité de ce dossier à celles d'un autre fichier, et liste les jours qui
 * diffèrent et les sorties d'un seul côté.
 * @param options Options de la ligne de commande.
 * @param referencePath Fichier d'empreintes de référence.
 * @returns Le nombre de problèmes (jours qui diffèrent, sorties d'un seul côté).
 * @throws Error si un des deux fichiers manque, si les commits diffèrent ou si rien n'est comparé.
 */
function compareFingerprints(options: Options, referencePath: string): number {
  const localPath = join(options.output, ORACLE_LINE_FINGERPRINTS_FILE_NAME);
  const local = readLineFingerprints(localPath);
  const reference = readLineFingerprints(referencePath);
  if (local === null)
    throw new Error(
      `${describeRepositoryPath(localPath)} absent : lance d'abord « npm run liturgie:oracle ».`,
    );
  if (reference === null) throw new Error(`${describeRepositoryPath(referencePath)} absent.`);
  const verdict = judgeLineFingerprints(reference, local, {
    reference: describeRepositoryPath(referencePath),
    candidate: describeRepositoryPath(localPath),
  });
  for (const line of verdict.lines) console.log(line);
  return verdict.problemCount;
}

/** Oracle du calendrier et de la messe : options, exécution, code de sortie. */
async function runCalendarOracleCommand(args: readonly string[]): Promise<number> {
  let options: Options;
  try {
    options = readOracleCommandOptions(args, {
      jobs: availableParallelism(),
      output: DEFAULT_ORACLE_OUTPUT_DIRECTORY,
    });
  } catch (error) {
    console.error(describeError(error));
    return ORACLE_EXIT_CODES.impossible;
  }
  try {
    const problemCount = options.isRunRequested ? await runOracle(options) : 0;
    const comparisonProblemCount =
      options.compareFingerprintsPath === null
        ? 0
        : compareFingerprints(options, options.compareFingerprintsPath);
    return chooseOracleExitCode(problemCount + comparisonProblemCount);
  } catch (error) {
    console.error(`Oracle impossible : ${describeError(error)}`);
    return ORACLE_EXIT_CODES.impossible;
  }
}

const args = process.argv.slice(2);
process.exitCode =
  args.includes(HOURS_FLAG) || args.includes(VOTIVE_OPTION)
    ? await runHoursOracleCommand(args)
    : await runCalendarOracleCommand(args);
