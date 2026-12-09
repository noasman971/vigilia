// Oracle du calendrier et de la messe : interroge le moteur Perl de Divinum Officium, version
// « Rubrics 1960 - 1960 », jour par jour, au commit épinglé (ADR 0008, sections 8.1, 8.2 et 8.9).
//
// npm run liturgie:oracle -- --from 2020 --to 2050 --propers
//
// Sorties dans .cache/reference/liturgy/oracle/ (elles contiennent des textes : jamais versionnées) :
// horas-<année>.jsonl, missa-<année>.jsonl, propers-<année>.jsonl, transfer-tables.json,
// temporal-substitutions-1960.json, oracle-manifest.json, oracle-line-fingerprints.json.
//
// Codes de sortie : 0 tout va bien ; 1 diagnostic non nul ou empreintes qui diffèrent ;
// 2 exécution impossible (copie, Perl, option, sortie invalide).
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
  buildLineFingerprints,
  compareLineFingerprints,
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
import { describeRepositoryPath, resolveRepositoryPath } from './paths.ts';
import { locatePerl, PERL_NOT_FOUND_MESSAGE } from './perl-runtime.ts';

const USAGE =
  'Usage : npm run liturgie:oracle [-- --from <année> --to <année> --propers --jobs <n> --output <dossier> ' +
  '--force --compare-fingerprints <fichier>]';

const EXIT_PROBLEM = 1;
const EXIT_IMPOSSIBLE = 2;

/** Années par défaut : celles de la comparaison (ADR 0008, section 8.8). */
const DEFAULT_FIRST_YEAR = 2020;
const DEFAULT_LAST_YEAR = 2050;

/** Années acceptées : calendrier grégorien, comme `transfer-tables.pl`. */
const MIN_YEAR = 1583;
const MAX_YEAR = 9999;

type Options = {
  firstYear: number;
  lastYear: number;
  includePropers: boolean;
  jobs: number;
  output: string;
  isForced: boolean;
  compareFingerprintsPath: string | null;
  isRunRequested: boolean;
};

const VALUE_OPTIONS = ['--from', '--to', '--jobs', '--output', '--compare-fingerprints'] as const;
type ValueOption = (typeof VALUE_OPTIONS)[number];

function isValueOption(name: string | undefined): name is ValueOption {
  return VALUE_OPTIONS.some((option) => option === name);
}

function readInteger(name: string, value: string, min: number, max: number): number {
  const number = /^\d+$/u.test(value) ? Number(value) : Number.NaN;
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new Error(`${name} : entier de ${min} à ${max} attendu, reçu « ${value} ».\n${USAGE}`);
  }
  return number;
}

function applyValueOption(options: Options, name: ValueOption, value: string): void {
  if (name === '--from') options.firstYear = readInteger(name, value, MIN_YEAR, MAX_YEAR);
  else if (name === '--to') options.lastYear = readInteger(name, value, MIN_YEAR, MAX_YEAR);
  else if (name === '--jobs') options.jobs = readInteger(name, value, 1, 256);
  else if (name === '--output') options.output = resolveRepositoryPath(value);
  else options.compareFingerprintsPath = resolveRepositoryPath(value);
}

function readOptions(args: string[]): Options {
  const options: Options = {
    firstYear: DEFAULT_FIRST_YEAR,
    lastYear: DEFAULT_LAST_YEAR,
    includePropers: false,
    jobs: availableParallelism(),
    output: DEFAULT_ORACLE_OUTPUT_DIRECTORY,
    isForced: false,
    compareFingerprintsPath: null,
    isRunRequested: false,
  };
  let hasRunOption = false;
  for (let index = 0; index < args.length; index++) {
    const name = args[index];
    if (name === '--propers' || name === '--force') {
      if (name === '--propers') options.includePropers = true;
      else options.isForced = true;
      hasRunOption = true;
      continue;
    }
    const value = args[index + 1];
    if (!isValueOption(name) || value === undefined) {
      throw new Error(`Argument inconnu ou sans valeur : ${args.slice(index).join(' ')}\n${USAGE}`);
    }
    applyValueOption(options, name, value);
    hasRunOption ||= name !== '--compare-fingerprints' && name !== '--output';
    index++;
  }
  if (options.firstYear > options.lastYear) throw new Error(`--from après --to.\n${USAGE}`);
  // Seul, --compare-fingerprints compare les empreintes déjà écrites, sans relancer l'oracle.
  options.isRunRequested = hasRunOption || options.compareFingerprintsPath === null;
  return options;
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
    perlVersion: readPerlVersion(perl.executable),
    platform: describeOraclePlatform(),
    scripts: Object.fromEntries(
      [scripts.liturgyOracle, scripts.transferTables, TEMPORAL_SUBSTITUTIONS_CODE_PATH].map((path) => [
        describeRepositoryPath(path),
        path,
      ]),
    ),
  });
  const previousManifest = options.isForced
    ? null
    : readOracleManifest(options.output, ORACLE_MANIFEST_FILE_NAME);
  return {
    perlExecutable: perl.executable,
    scripts,
    cacheDirectory,
    outputDirectory: options.output,
    cacheKey,
    previousManifest,
    log: (message) => console.log(message),
  };
}

function listYears(options: Options): number[] {
  return Array.from(
    { length: options.lastYear - options.firstYear + 1 },
    (_, index) => options.firstYear + index,
  );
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

/** Taille des sorties de l'exécution, jours (office et messe) et propres séparés. */
function measureOutputSizes(
  outcomes: readonly OracleJobOutcome[],
  outputDirectory: string,
): { days: number; propers: number } {
  const sizes = { days: 0, propers: 0 };
  for (const { fileName, output } of outcomes) {
    const size = statSync(join(outputDirectory, fileName)).size;
    if (output.kind === 'propers') sizes.propers += size;
    else if (output.kind === 'horas' || output.kind === 'missa') sizes.days += size;
  }
  return sizes;
}

function printRunSummary(outcomes: readonly OracleJobOutcome[], options: Options, durationMs: number): void {
  const computed = outcomes.filter((outcome) => !outcome.isReused).length;
  const sizes = measureOutputSizes(outcomes, options.output);
  console.log(
    `Oracle ${options.firstYear}-${options.lastYear}${options.includePropers ? ' avec les propres' : ''} : ` +
      `${computed} sortie(s) calculée(s), ${outcomes.length - computed} reprise(s) du cache, ` +
      `${(durationMs / 1000).toFixed(1)} s (${options.jobs} processus).`,
  );
  console.log(`Taille : jours ${formatMegabytes(sizes.days)}, propres ${formatMegabytes(sizes.propers)}.`);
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
  const jobs = listOracleJobs(listYears(options), options.includePropers);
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
 * diffèrent.
 * @param options Options de la ligne de commande.
 * @returns Le nombre de jours qui diffèrent.
 * @throws Error si un des deux fichiers manque.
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
  const comparison = compareLineFingerprints(reference, local);
  console.log(
    `Empreintes : ${reference.platform} (${describeRepositoryPath(referencePath)}) face à ${local.platform} ; ` +
      `${comparison.comparedOutputs.length} sortie(s) comparée(s), ${comparison.differingDays.length} jour(s) différent(s).`,
  );
  for (const name of comparison.onlyInReference) console.log(`  seulement dans la référence : ${name}`);
  for (const name of comparison.onlyInCandidate) console.log(`  seulement ici : ${name}`);
  for (const day of comparison.differingDays) console.log(`  ${day.date} : ${day.units.join(', ')}`);
  return comparison.differingDays.length;
}

let options: Options;
try {
  options = readOptions(process.argv.slice(2));
} catch (error) {
  console.error(describeError(error));
  process.exit(EXIT_IMPOSSIBLE);
}

try {
  const problemCount = options.isRunRequested ? await runOracle(options) : 0;
  const differingDayCount =
    options.compareFingerprintsPath === null
      ? 0
      : compareFingerprints(options, options.compareFingerprintsPath);
  process.exitCode = problemCount > 0 || differingDayCount > 0 ? EXIT_PROBLEM : 0;
} catch (error) {
  console.error(`Oracle impossible : ${describeError(error)}`);
  process.exitCode = EXIT_IMPOSSIBLE;
}
