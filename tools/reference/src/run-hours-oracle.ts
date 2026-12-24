/**
 * Commande `npm run liturgie:oracle -- --hours` : oracle des heures de l'office, par le moteur Perl de
 * Divinum Officium, heure par heure. Lancée par `run-liturgy-oracle.ts` ; l'oracle du calendrier et de la
 * messe n'est ni lu ni recalculé.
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
import { readHoursManifest, type HoursCacheKey, type HoursManifest } from './liturgy/hours-manifest.ts';
import {
  HOURS_MANIFEST_FILE_NAME,
  HOURS_ORACLE_SCRIPT_PATH,
  describeHoursFileName,
} from './liturgy/hours-paths.ts';
import {
  listHoursOutputProblems,
  runHoursMonths,
  type HoursMonthOutcome,
  type HoursRunContext,
} from './liturgy/hours-run.ts';
import { describeMissingTemplates, readHoursTemplate } from './liturgy/hours-template.ts';
import { ORACLE_EXIT_CODES, chooseOracleExitCode } from './liturgy/oracle-command.ts';
import { computeOracleCacheKey, readSparseCheckoutPatterns } from './liturgy/oracle-manifest.ts';
import { describeOraclePlatform, prepareOutputDirectory, readPerlVersion } from './liturgy/run-oracle.ts';
import { describeRepositoryPath } from './paths.ts';
import { PERL_NOT_FOUND_MESSAGE, locatePerl } from './perl-runtime.ts';

/** Manifeste précédent. Avec `--force`, un manifeste illisible est ignoré, et signalé. */
function readPreviousManifest(options: HoursOracleOptions): HoursManifest | null {
  try {
    return readHoursManifest(options.output);
  } catch (error) {
    if (!options.isForced) throw error;
    console.log(`Manifeste précédent ignoré (--force) : ${describeError(error)}`);
    return null;
  }
}

function computeCacheKey(commit: string, cacheDirectory: string, perlExecutable: string): HoursCacheKey {
  const template = readHoursTemplate(cacheDirectory);
  const key = computeOracleCacheKey({
    divinumOfficiumCommit: commit,
    sparseCheckoutPatterns: readSparseCheckoutPatterns(cacheDirectory),
    perlVersion: readPerlVersion(perlExecutable),
    platform: describeOraclePlatform(),
    scripts: { [describeRepositoryPath(HOURS_ORACLE_SCRIPT_PATH)]: HOURS_ORACLE_SCRIPT_PATH },
  });
  return { ...key, template: { state: template.state, files: { ...template.files } } };
}

/** Contrôle la copie de Divinum Officium et Perl, puis prépare le contexte. */
function prepareContext(options: HoursOracleOptions): HoursRunContext {
  const config = readDivinumOfficiumConfig(DEFAULT_CONTENT_PATHS.divinumOfficiumConfig);
  const cacheDirectory = DEFAULT_CONTENT_PATHS.divinumOfficiumCache;
  const inspection = inspectDivinumOfficiumCache(config, cacheDirectory, 'public');
  const problem = describeCacheProblem(inspection, config, cacheDirectory);
  if (problem !== null) throw new Error(problem);
  const perl = locatePerl();
  if (perl === null) throw new Error(PERL_NOT_FOUND_MESSAGE);
  return {
    perlExecutable: perl.executable,
    scriptPath: HOURS_ORACLE_SCRIPT_PATH,
    cacheDirectory,
    outputDirectory: options.output,
    cacheKey: computeCacheKey(config.commit, cacheDirectory, perl.executable),
    previousManifest: readPreviousManifest(options),
    isForced: options.isForced,
    log: (message) => console.log(message),
  };
}

function printSummary(
  outcomes: readonly HoursMonthOutcome[],
  options: HoursOracleOptions,
  durationMs: number,
): void {
  const reused = outcomes.filter((outcome) => outcome.isReused).length;
  const bytes = outcomes.reduce(
    (sum, { fileName }) => sum + statSync(join(options.output, fileName)).size,
    0,
  );
  console.log(
    `Oracle des heures ${options.range.first} à ${options.range.last} : ${outcomes.length - reused} mois ` +
      `calculé(s), ${reused} repris du cache, ${(durationMs / 1000).toFixed(1)} s ` +
      `(${options.jobs} processus au plus), ${(bytes / 1_000_000).toFixed(1)} Mo.`,
  );
  console.log(`Manifeste : ${describeRepositoryPath(join(options.output, HOURS_MANIFEST_FILE_NAME))}.`);
}

async function runHoursOracle(options: HoursOracleOptions): Promise<number> {
  const startedAt = Date.now();
  const context = prepareContext(options);
  const months = listMonths(options.range);
  prepareOutputDirectory(options.output, months.map(describeHoursFileName));
  const missingTemplates = describeMissingTemplates(context.cacheKey.template);
  if (missingTemplates !== null) console.log(`Attention : ${missingTemplates}`);
  const { outcomes, failures } = await runHoursMonths(months, options.jobs, context);
  if (failures.length > 0) {
    const messages = failures.map(({ fileName, error }) => `- ${fileName} : ${describeError(error)}`);
    throw new Error(`${failures.length} mois non produit(s) :\n${messages.join('\n')}`);
  }
  printSummary(outcomes, options, Date.now() - startedAt);
  const problems = outcomes.flatMap(({ fileName, output }) => listHoursOutputProblems(fileName, output));
  for (const problem of problems) console.log(`Diagnostic : ${problem}`);
  if (problems.length === 0) console.log('Diagnostics : tous à 0.');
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
