// Script « liturgie:heures » : chaque heure que le moteur sait composer en entier (`ASSEMBLED_HOURS`, whole-hours.ts),
// confrontée à Divinum Officium ligne à ligne, sur les mois de l'oracle des heures (`liturgie:oracle -- --hours`).
//
// npm run liturgie:heures                                                  → la plage de hours-expected-counts.json
// npm run liturgie:heures -- --from 2020 --to 2050 --hours-oracle <dossier> → une autre plage, un autre dossier
// npm run liturgie:heures -- --office oracle                               → l'office pris dans l'oracle
// npm run liturgie:heures -- --votive C12                                  → le Petit Office, 2028, 2035 et 2038
//
// Par défaut, le moteur choisit lui-même l'office de chaque heure. Pris dans l'oracle, seule la composition est jugée.
// Le Petit Office a son oracle (`liturgie:oracle -- --hours --votive C12`) ; son office choisi est comparé aussi.
// Rapport avec textes, jamais versionné : whole-hours.json, ou little-office.json, dans --output. Codes de sortie : 0 tout est égal ;
// 1 une différence, ou une heure absente ; 2 comparaison impossible (option, oracle, base).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DEFAULT_CONTENT_PATHS, describeError, readDivinumOfficiumConfig } from '@vigilia/content-builder';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase, type OpenedContentDatabase } from '@vigilia/content-reader/node';
import {
  readWholeHoursOptions,
  type MonthRange,
  type OfficeOrigin,
  type WholeHoursOptions,
} from './liturgy/hours-command.ts';
import { readHoursExpectedCounts } from './liturgy/hours-expected-counts.ts';
import { openHoursOracle } from './liturgy/hours-outputs.ts';
import { findHoursPass } from './liturgy/hours-pass.ts';
import { HOURS_EXPECTED_COUNTS_PATH } from './liturgy/hours-paths.ts';
import { LITURGY_EXIT_CODES } from './liturgy/liturgy-command.ts';
import { readComparedDatabase } from './liturgy/liturgy-run.ts';
import { computeScriptFingerprints } from './liturgy/oracle-manifest.ts';
import {
  createHourOpener,
  createLittleOfficeOpener,
  describeWholeHours,
  listWholeHoursProblems,
  runWholeHoursComparison,
  type WholeHoursComparison,
} from './liturgy/whole-hours.ts';
import { describeRepositoryPath } from './paths.ts';

/** Rapports : un nom par passe, pour que l'une n'écrase pas l'autre. */
const REPORT_FILE_NAME = 'whole-hours.json';
const LITTLE_OFFICE_REPORT_FILE_NAME = 'little-office.json';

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
  path: string,
  measured: Pick<WholeHoursOptions, 'votive' | 'office'> & { readonly ranges: readonly MonthRange[] },
  comparison: WholeHoursComparison,
): void {
  mkdirSync(dirname(path), { recursive: true });
  const report = {
    ...measured,
    counts: Object.fromEntries(comparison.countsByHour),
    differenceCount: comparison.differences.length,
    differences: comparison.differences.slice(0, MAX_WRITTEN_DIFFERENCES),
  };
  writeFileSync(path, `${JSON.stringify(report, null, 2)}\n`);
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
    const { votive, office } = options;
    const pass = findHoursPass(votive);
    const ranges = options.ranges ?? [readHoursExpectedCounts(HOURS_EXPECTED_COUNTS_PATH).range];
    const pinnedCommit = readDivinumOfficiumConfig(DEFAULT_CONTENT_PATHS.divinumOfficiumConfig).commit;
    const origin = { pinnedCommit, scripts: computeScriptFingerprints(pass.scripts), pass };
    const reads = ranges.map((range) => ({
      range,
      oracle: openHoursOracle(options.hoursOracle, origin, range),
    }));
    const basePath = options.base ?? DEFAULT_CONTENT_PATHS.publicDatabase;
    readComparedDatabase(basePath, pinnedCommit);
    database = openContentDatabase(basePath);
    const base = { data: readCalendarData(database.rows), texts: createTextLookup(database.rows) };
    const open = votive === null ? createHourOpener(base, office) : createLittleOfficeOpener(base);
    const comparison = runWholeHoursComparison(reads, open);
    const reportName = votive === null ? REPORT_FILE_NAME : LITTLE_OFFICE_REPORT_FILE_NAME;
    const reportPath = join(options.output, reportName);
    writeReport(reportPath, { votive, ranges, office }, comparison);
    const subject = votive === null ? 'Heures entières' : 'Petit Office, heures entières';
    const periods = ranges.map(({ first, last }) => `${first} à ${last}`).join(', ');
    const chosenBy = OFFICE_ORIGIN_LABELS[office];
    console.log(`${subject}, ${periods}, ${chosenBy}, politique divinum-officium.`);
    for (const line of describeWholeHours(comparison)) console.log(line);
    const problems = listWholeHoursProblems(comparison, ranges);
    for (const problem of problems.slice(0, MAX_PRINTED_PROBLEMS)) console.log(`Échec : ${problem}`);
    if (problems.length > MAX_PRINTED_PROBLEMS) console.log(`… ${problems.length} en tout.`);
    console.log(`Rapport : ${describeRepositoryPath(reportPath)}.`);
    return problems.length > 0 ? LITURGY_EXIT_CODES.checkFailed : LITURGY_EXIT_CODES.success;
  } catch (error) {
    console.error(`Comparaison des heures entières impossible : ${describeError(error)}`);
    return LITURGY_EXIT_CODES.impossible;
  } finally {
    database?.close();
  }
}

process.exitCode = runCommand(process.argv.slice(2));
