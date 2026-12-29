/**
 * Commande `npm run liturgie:oracle -- --hours` : oracle des heures de l'office, par le moteur Perl de
 * Divinum Officium, heure par heure. Lancée par `run-liturgy-oracle.ts` ; l'oracle du calendrier et de la
 * messe n'est ni lu ni recalculé. Avec `--votive C12` : le Petit Office de la Sainte Vierge, dans un dossier à part.
 */
import { statSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEFAULT_CONTENT_PATHS,
  describeCacheProblem,
  describeError,
  inspectDivinumOfficiumCache,
  readDivinumOfficiumConfig,
} from '@vigilia/content-builder';
import { listMonths, readHoursOracleOptions, type HoursOracleOptions } from './liturgy/hours-command.ts';
import { readHoursManifest, refuseOtherPass, type HoursManifest } from './liturgy/hours-manifest.ts';
import { findHoursPass, type HoursPass } from './liturgy/hours-pass.ts';
import { HOURS_MANIFEST_FILE_NAME, describeHoursFileName } from './liturgy/hours-paths.ts';
import {
  SEPARATED_HEADINGS_DIAGNOSTIC,
  listHoursOutputProblems,
  runHoursMonths,
  type HoursMonthOutcome,
  type HoursRunContext,
} from './liturgy/hours-run.ts';
import { ORACLE_EXIT_CODES, chooseOracleExitCode } from './liturgy/oracle-command.ts';
import { computeOracleCacheKey, readSparseCheckoutPatterns } from './liturgy/oracle-manifest.ts';
import { describeOraclePlatform, prepareOutputDirectory, readPerlVersion } from './liturgy/run-oracle.ts';
import { describeRepositoryPath } from './paths.ts';
import { PERL_NOT_FOUND_MESSAGE, locatePerl } from './perl-runtime.ts';

/** Manifeste précédent. Avec `--force`, un manifeste illisible est ignoré, et signalé. */
function readPreviousManifest(options: HoursOracleOptions, pass: HoursPass): HoursManifest | null {
  try {
    return readHoursManifest(options.output, pass);
  } catch (error) {
    if (!options.isForced) throw error;
    console.log(`Manifeste précédent ignoré (--force) : ${describeError(error)}`);
    return null;
  }
}

/** Contrôle la copie de Divinum Officium (gabarits compris) et Perl, puis prépare le contexte. */
function prepareContext(options: HoursOracleOptions, pass: HoursPass): HoursRunContext {
  const config = readDivinumOfficiumConfig(DEFAULT_CONTENT_PATHS.divinumOfficiumConfig);
  const cacheDirectory = DEFAULT_CONTENT_PATHS.divinumOfficiumCache;
  const inspection = inspectDivinumOfficiumCache(config, cacheDirectory, 'public');
  const problem = describeCacheProblem(inspection, config, cacheDirectory);
  if (problem !== null) throw new Error(problem);
  const perl = locatePerl();
  if (perl === null) throw new Error(PERL_NOT_FOUND_MESSAGE);
  const previousManifest = readPreviousManifest(options, pass);
  refuseOtherPass(previousManifest, pass, options.output);
  return {
    perlExecutable: perl.executable,
    scriptPath: pass.scriptPath,
    cacheDirectory,
    outputDirectory: options.output,
    cacheKey: computeOracleCacheKey({
      divinumOfficiumCommit: config.commit,
      sparseCheckoutPatterns: readSparseCheckoutPatterns(cacheDirectory),
      perlVersion: readPerlVersion(perl.executable),
      platform: describeOraclePlatform(),
      scripts: pass.scripts,
    }),
    previousManifest,
    isForced: options.isForced,
    winnerPattern: pass.winnerPattern,
    log: (message) => console.log(message),
  };
}

function printSummary(
  outcomes: readonly HoursMonthOutcome[],
  options: HoursOracleOptions,
  { pass, durationMs }: { pass: HoursPass; durationMs: number },
): void {
  const reused = outcomes.filter((outcome) => outcome.isReused).length;
  const bytes = outcomes.reduce(
    (sum, { fileName }) => sum + statSync(join(options.output, fileName)).size,
    0,
  );
  const hours = outcomes.reduce((sum, { output }) => sum + output.hourCount, 0);
  const ranges = options.ranges.map(({ first, last }) => `${first} à ${last}`).join(', ');
  console.log(
    `${pass.title}, ${ranges} : ${hours} heures, ${outcomes.length - reused} mois ` +
      `calculé(s), ${reused} repris du cache, ${(durationMs / 1000).toFixed(1)} s ` +
      `(${options.jobs} processus au plus), ${(bytes / 1_000_000).toFixed(1)} Mo.`,
  );
  console.log(`Manifeste : ${describeRepositoryPath(join(options.output, HOURS_MANIFEST_FILE_NAME))}.`);
}

/** Diagnostics sans problème, étiquettes rendues à leur section comprises, s'il y en a. */
function describeCleanDiagnostics(outcomes: readonly HoursMonthOutcome[]): string {
  const separated = outcomes.reduce(
    (sum, { output }) => sum + (output.diagnostics[SEPARATED_HEADINGS_DIAGNOSTIC] ?? 0),
    0,
  );
  const exception =
    separated === 0 ? '' : `, sauf merged-headings : ${separated} étiquettes, toutes rendues à leur section`;
  return `Diagnostics : tous à 0${exception}.`;
}

async function runHoursOracle(options: HoursOracleOptions): Promise<number> {
  const startedAt = Date.now();
  const pass = findHoursPass(options.votive);
  const context = prepareContext(options, pass);
  const months = options.ranges.flatMap(listMonths);
  prepareOutputDirectory(options.output, months.map(describeHoursFileName));
  const { outcomes, failures } = await runHoursMonths(months, options.jobs, context);
  if (failures.length > 0) {
    const messages = failures.map(({ fileName, error }) => `- ${fileName} : ${describeError(error)}`);
    throw new Error(`${failures.length} mois non produit(s) :\n${messages.join('\n')}`);
  }
  printSummary(outcomes, options, { pass, durationMs: Date.now() - startedAt });
  const problems = outcomes.flatMap(({ fileName, output }) => listHoursOutputProblems(fileName, output));
  for (const problem of problems) console.log(`Diagnostic : ${problem}`);
  if (problems.length === 0) console.log(describeCleanDiagnostics(outcomes));
  return problems.length;
}

/**
 * Lance la commande.
 * @param args Arguments, `--hours` compris.
 * @returns Code de sortie (`ORACLE_EXIT_CODES`).
 */
export async function runHoursOracleCommand(args: readonly string[]): Promise<number> {
  try {
    const options = readHoursOracleOptions(args, new Date().getFullYear());
    return chooseOracleExitCode(await runHoursOracle(options));
  } catch (error) {
    console.error(`Oracle des heures impossible : ${describeError(error)}`);
    return ORACLE_EXIT_CODES.impossible;
  }
}
