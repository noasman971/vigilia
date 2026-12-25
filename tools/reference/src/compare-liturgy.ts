// Script « liturgie:comparer » : compare, jour par jour, le calendrier et la messe de Vigilia à ceux du
// moteur Perl de Divinum Officium (oracle de « liturgie:oracle »), clé par clé, sur les années de
// tools/reference/liturgy-expected-counts.json (2020-2050), en deux passes : fidélité
// (divinum-officium) et réglages (current) (ADR 0008, sections 7.5 et 8.3 à 8.9).
//
// npm run liturgie:comparer                          → rapports complets, code 0
// npm run liturgie:comparer -- --check               → contrôle strict (CI)
// npm run liturgie:comparer -- --update-expected-counts → réécrit tools/reference/liturgy-expected-counts.json
// npm run liturgie:comparer -- --policy written-rubrics  → rapport d'impact face à current
// npm run liturgie:comparer -- --decision <id>=<option>  → rapport d'impact face à current
// npm run liturgie:comparer -- --hours …             → les heures de l'office, à part (src/compare-hours.ts) ;
//                                                      rien de ce qui suit n'est lancé
//
// Rapports dans --output (par défaut .cache/reference/liturgy, ignoré par Git) : summary.json,
// differences.json, report.md, impact/, et liturgy-expected-counts.measured.json (nombres mesurés, sans
// texte ; la CI le montre si la comparaison échoue). La console n'affiche que des chiffres, des unités
// et des empreintes. Codes de sortie (src/liturgy/liturgy-command.ts) : 0 succès ; 1 (avec --check) problème ;
// 2 comparaison impossible (option, oracle, base, fichier versionné absent ou invalide).
import { DEFAULT_CONTENT_PATHS, describeError, readDivinumOfficiumConfig } from '@vigilia/content-builder';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import { runHoursCompareCommand } from './compare-hours.ts';
import { formatCount } from './fidelity-report.ts';
import { createEngineVigiliaSide } from './liturgy/engine-vigilia-side.ts';
import { HOURS_FLAG } from './liturgy/hours-command.ts';
import {
  LITURGY_EXIT_CODES,
  chooseLiturgyExitCode,
  readLiturgyCommandOptions,
  type LiturgyCommandOptions,
} from './liturgy/liturgy-command.ts';
import { runLiturgyCommand, type LiturgyRunOutcome } from './liturgy/liturgy-run.ts';
import {
  LITURGY_CLASSIFICATIONS_PATH,
  LITURGY_EXPECTED_COUNTS_PATH,
  MEASURED_LITURGY_COUNTS_FILE_NAME,
} from './liturgy/oracle-paths.ts';
import { describeRepositoryPath } from './paths.ts';

function printPasses(outcome: LiturgyRunOutcome): void {
  const { comparison, context } = outcome;
  console.log(
    `Comparaison liturgique (${context.mode}) : ${formatCount(comparison.range.days)} jours, ` +
      `${formatCount(comparison.range.masses)} messes, ${formatCount(comparison.range.properSections)} sections des propres lues dans l'oracle ; ` +
      `oracle ${context.platform} (référence ${context.referencePlatform}) ; ${context.durationSeconds} s.`,
  );
  console.log(`Côté Vigilia : ${context.vigiliaSide} ; clés actives : ${context.activeFamilies.length}.`);
  for (const pass of comparison.passes) {
    const families = [...pass.countsByFamily].map(
      ([family, counts]) =>
        `${family} ${counts.identical}/${counts.identicalModuloBlankLines}/${counts.different}`,
    );
    console.log(
      `- passe ${pass.pass.role} (${pass.pass.settings.policy}) : ${formatCount(pass.differences.length)} écart(s)` +
        (families.length === 0
          ? '.'
          : ` ; identiques/aux lignes vides près/différents : ${families.join(', ')}.`),
    );
  }
  console.log(
    `Contrôle de l'oracle : Laudes = messe 1 sur ${formatCount(comparison.laudesEqualsMass)} jours.`,
  );
  if (context.excludedDates.length > 0) {
    console.log(
      `Avertissement : ${context.excludedDates.length} jour(s) dépendant de la plateforme ôtés sous ${context.platform}.`,
    );
  }
}

/** Empreintes de l'oracle, pour le journal de la CI (procédure de l'ADR 0008, section 8.9). */
function printFingerprints(outcome: LiturgyRunOutcome): void {
  console.log(`Empreintes de l'oracle (${outcome.context.platform}) :`);
  for (const [fileName, fingerprint] of Object.entries(outcome.comparison.fingerprints).sort()) {
    console.log(`  ${fileName} ${fingerprint}`);
  }
}

function printVerdict(outcome: LiturgyRunOutcome, options: LiturgyCommandOptions): void {
  const { verdict } = outcome;
  if (verdict === null) return;
  console.log(
    `pendingR1 : ${verdict.pendingR1} ; écarts des réglages hors fidélité : ${verdict.attributed.length} ; ` +
      `tables de transfert : ${verdict.measured.transferTables.tables}.`,
  );
  for (const warning of verdict.warnings) console.log(`Avertissement : ${warning}`);
  const isUpdating = options.mode === 'update-expected-counts';
  const problems = isUpdating
    ? verdict.problems.filter((problem) => !verdict.countProblems.includes(problem))
    : verdict.problems;
  if (isUpdating) console.log(`${verdict.mismatches.length} nombre(s) ou empreinte(s) mis à jour.`);
  for (const problem of problems)
    console.log(`${options.mode === 'check' ? 'Échec' : 'À voir'} : ${problem}`);
  if (problems.length === 0) console.log('Aucun problème.');
}

function printOutputs(outcome: LiturgyRunOutcome, options: LiturgyCommandOptions): void {
  if (outcome.hasWrittenExpectedCounts) {
    console.log(
      `${describeRepositoryPath(LITURGY_EXPECTED_COUNTS_PATH)} réécrit : relis le diff et justifie-le au commit.`,
    );
  }
  if (outcome.context.impactFile !== null) console.log(`Rapport d'impact : ${outcome.context.impactFile}.`);
  const measured = outcome.verdict === null ? '' : `, ${MEASURED_LITURGY_COUNTS_FILE_NAME}`;
  console.log(
    `Rapports dans ${describeRepositoryPath(options.output)} : summary.json, differences.json, report.md${measured}.`,
  );
}

/** Lance la comparaison du calendrier et de la messe. */
function compareCalendarAndMass(options: LiturgyCommandOptions): number {
  // Le moteur lit le calendrier et les textes de la base comparée (--base), au schéma courant : une base à reconstruire
  // rend la comparaison impossible (code 2).
  let database: ReturnType<typeof openContentDatabase> | null = null;
  try {
    const config = readDivinumOfficiumConfig(DEFAULT_CONTENT_PATHS.divinumOfficiumConfig);
    database = openContentDatabase(options.base);
    const outcome = runLiturgyCommand(options, {
      pinnedCommit: config.commit,
      classificationsPath: LITURGY_CLASSIFICATIONS_PATH,
      expectedCountsPath: LITURGY_EXPECTED_COUNTS_PATH,
      side: createEngineVigiliaSide(readCalendarData(database.rows), createTextLookup(database.rows)),
    });
    printPasses(outcome);
    if (options.mode === 'check' || options.mode === 'update-expected-counts') printFingerprints(outcome);
    printVerdict(outcome, options);
    printOutputs(outcome, options);
    return chooseLiturgyExitCode(options.mode, outcome.verdict?.problems.length ?? 0);
  } catch (error) {
    console.error(describeError(error));
    return LITURGY_EXIT_CODES.impossible;
  } finally {
    database?.close();
  }
}

/** Options, puis comparaison du calendrier et de la messe. */
function runCalendarCompareCommand(args: readonly string[]): number {
  let options: LiturgyCommandOptions;
  try {
    options = readLiturgyCommandOptions(args);
  } catch (error) {
    console.error(describeError(error));
    return LITURGY_EXIT_CODES.impossible;
  }
  return compareCalendarAndMass(options);
}

const args = process.argv.slice(2);
process.exitCode = args.includes(HOURS_FLAG) ? runHoursCompareCommand(args) : runCalendarCompareCommand(args);
