// Script « liturgie:heures » : chaque heure que le moteur sait composer en entier (`ASSEMBLED_HOURS`, whole-hours.ts),
// confrontée à Divinum Officium ligne à ligne, sur les mois de l'oracle des heures (`liturgie:oracle -- --hours`).
//
// npm run liturgie:heures                                                  → la plage de hours-expected-counts.json
// npm run liturgie:heures -- --from 2020 --to 2050 --hours-oracle <dossier> → une autre plage, un autre dossier
// npm run liturgie:heures -- --office oracle                               → l'office pris dans l'oracle
//
// Par défaut, le moteur choisit lui-même l'office de chaque heure. Pris dans l'oracle, seule la composition est jugée.
// Rapport avec textes, jamais versionné : whole-hours.json dans --output. Codes de sortie : 0 tout est égal ;
// 1 une différence, ou une heure absente ; 2 comparaison impossible (option, oracle, base).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_CONTENT_PATHS, describeError, readDivinumOfficiumConfig } from '@vigilia/content-builder';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase, type OpenedContentDatabase } from '@vigilia/content-reader/node';
import { readWholeHoursOptions, type MonthRange, type OfficeOrigin } from './liturgy/hours-command.ts';
import { readHoursExpectedCounts } from './liturgy/hours-expected-counts.ts';
import { openHoursOracle } from './liturgy/hours-outputs.ts';
import { HOURS_EXPECTED_COUNTS_PATH, HOURS_ORACLE_SCRIPTS } from './liturgy/hours-paths.ts';
import { LITURGY_EXIT_CODES } from './liturgy/liturgy-command.ts';
import { readComparedDatabase } from './liturgy/liturgy-run.ts';
import { computeScriptFingerprints } from './liturgy/oracle-manifest.ts';
import {
  createHourOpener,
  describeWholeHours,
  listWholeHoursProblems,
  runWholeHoursComparison,
  type WholeHoursComparison,
} from './liturgy/whole-hours.ts';
import { describeRepositoryPath } from './paths.ts';

const REPORT_FILE_NAME = 'whole-hours.json';

/** Différences écrites en entier au plus ; toutes sont comptées. */
const MAX_WRITTEN_DIFFERENCES = 200;

/** Problèmes affichés au plus. */
const MAX_PRINTED_PROBLEMS = 20;

/** D'où vient l'office, avec les mots de la console. */
const OFFICE_ORIGIN_LABELS: Readonly<Record<OfficeOrigin, string>> = {
  engine: 'office choisi par le moteur',
  oracle: "office pris dans l'oracle",
};

function writeReport(
  directory: string,
  measured: { readonly range: MonthRange; readonly office: OfficeOrigin },
  comparison: WholeHoursComparison,
): void {
  mkdirSync(directory, { recursive: true });
  const report = {
    ...measured,
    counts: Object.fromEntries(comparison.countsByHour),
    differenceCount: comparison.differences.length,
    differences: comparison.differences.slice(0, MAX_WRITTEN_DIFFERENCES),
  };
  writeFileSync(join(directory, REPORT_FILE_NAME), `${JSON.stringify(report, null, 2)}\n`);
}

/**
 * Lance la commande.
 * @param args Arguments.
 * @returns Code de sortie.
 */
function runCommand(args: readonly string[]): number {
  let database: OpenedContentDatabase | null = null;
  try {
    const options = readWholeHoursOptions(args);
    const range = options.range ?? readHoursExpectedCounts(HOURS_EXPECTED_COUNTS_PATH).range;
    const pinnedCommit = readDivinumOfficiumConfig(DEFAULT_CONTENT_PATHS.divinumOfficiumConfig).commit;
    const scripts = computeScriptFingerprints(HOURS_ORACLE_SCRIPTS);
    const oracle = openHoursOracle(options.hoursOracle, { pinnedCommit, scripts }, range);
    const basePath = options.base ?? DEFAULT_CONTENT_PATHS.publicDatabase;
    readComparedDatabase(basePath, pinnedCommit);
    database = openContentDatabase(basePath);
    const base = { data: readCalendarData(database.rows), texts: createTextLookup(database.rows) };
    const { office } = options;
    const comparison = runWholeHoursComparison(oracle, range, createHourOpener(base, office));
    writeReport(options.output, { range, office }, comparison);
    const origin = OFFICE_ORIGIN_LABELS[office];
    console.log(`Heures entières, ${range.first} à ${range.last}, ${origin}, politique divinum-officium.`);
    for (const line of describeWholeHours(comparison)) console.log(line);
    const problems = listWholeHoursProblems(comparison, range);
    for (const problem of problems.slice(0, MAX_PRINTED_PROBLEMS)) console.log(`Échec : ${problem}`);
    if (problems.length > MAX_PRINTED_PROBLEMS) console.log(`… ${problems.length} en tout.`);
    console.log(`Rapport : ${describeRepositoryPath(join(options.output, REPORT_FILE_NAME))}.`);
    return problems.length > 0 ? LITURGY_EXIT_CODES.checkFailed : LITURGY_EXIT_CODES.success;
  } catch (error) {
    console.error(`Comparaison des heures entières impossible : ${describeError(error)}`);
    return LITURGY_EXIT_CODES.impossible;
  } finally {
    database?.close();
  }
}

process.exitCode = runCommand(process.argv.slice(2));
