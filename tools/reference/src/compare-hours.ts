/**
 * Commande `npm run liturgie:comparer -- --hours` : les heures de Vigilia face à celles du moteur Perl de
 * Divinum Officium (oracle de `liturgie:oracle -- --hours`), clé par clé. Lancée par `compare-liturgy.ts` ;
 * la comparaison du calendrier et de la messe n'est pas lancée.
 *
 * Rapports dans `.cache/reference/liturgy/hours/comparison/` (avec textes, jamais versionnés) :
 * `summary.json`, `differences.json`. La console n'affiche que des nombres et des unités.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_CONTENT_PATHS, describeError, readDivinumOfficiumConfig } from '@vigilia/content-builder';
import { readHoursCompareOptions, type HoursCompareOptions } from './liturgy/hours-command.ts';
import { runHoursComparison, type HoursCompareOutcome } from './liturgy/hours-compare-run.ts';
import type { HoursVigiliaSide } from './liturgy/hours-comparison.ts';
import {
  HOURS_EXPECTED_COUNTS_UPDATE_HINT,
  readHoursExpectedCounts,
  writeHoursExpectedCounts,
} from './liturgy/hours-expected-counts.ts';
import { HOUR_KEYS } from './liturgy/hours-keys.ts';
import { HOURS_EXPECTED_COUNTS_PATH } from './liturgy/hours-paths.ts';
import { LITURGY_EXIT_CODES } from './liturgy/liturgy-command.ts';
import { describeRepositoryPath } from './paths.ts';

/**
 * Côté Vigilia des heures : le moteur n'en calcule pas encore (lots L3 à L18). Le premier lot qui active une
 * clé le crée ici.
 */
const ENGINE_HOURS_SIDE: HoursVigiliaSide | null = null;

/** Problèmes affichés au plus ; tous sont dans `summary.json`. */
const MAX_PRINTED_PROBLEMS = 20;

function writeReports(outcome: HoursCompareOutcome, directory: string): void {
  mkdirSync(directory, { recursive: true });
  const write = (name: string, value: unknown): void =>
    writeFileSync(join(directory, name), `${JSON.stringify(value, null, 2)}\n`);
  write('summary.json', {
    measured: outcome.measured,
    missingTemplates: outcome.missingTemplates,
    suspendedKeys: outcome.suspendedKeys.map(({ family }) => family),
    coverage: Object.fromEntries(outcome.coverage.byFamily),
    uncoveredParts: Object.fromEntries(outcome.coverage.uncoveredParts),
    problems: outcome.problems,
    mismatches: outcome.mismatches,
  });
  write('differences.json', {
    fidelity: outcome.comparison?.fidelity.differences ?? [],
    settings: outcome.comparison?.attributed ?? [],
  });
}

function printKeys(outcome: HoursCompareOutcome): void {
  const { comparedKeys, comparison, missingTemplates, suspendedKeys } = outcome;
  const templateKeys = HOUR_KEYS.filter(({ definition }) => definition.source === 'template');
  console.log(`Clés : ${HOUR_KEYS.length} définies, ${comparedKeys.length} comparée(s).`);
  if (comparison === null) console.log('Côté Vigilia : le moteur ne calcule pas encore les heures.');
  if (missingTemplates !== null) {
    const names = [...new Set(templateKeys.map(({ definition }) => definition.key))].join(', ');
    console.log(
      `Clés désactivées (${templateKeys.length} : ${names}), dont ${suspendedKeys.length} déclarée(s) : ${missingTemplates}`,
    );
  }
  for (const [family, counts] of comparison?.fidelity.countsByFamily ?? []) {
    console.log(
      `- ${family} : ${counts.identical} identiques, ${counts.identicalModuloBlankLines} aux lignes vides près, ` +
        `${counts.different} différentes, ${counts.bothEmpty} vides des deux côtés, ${counts.special} « Special ».`,
    );
  }
}

/** Familles disponibles auxquelles l'oracle ne donne jamais de valeur sur la plage. */
function listAlwaysEmptyFamilies({ coverage, missingTemplates }: HoursCompareOutcome): string[] {
  return HOUR_KEYS.filter(
    ({ definition, family }) =>
      (definition.source !== 'template' || missingTemplates === null) &&
      coverage.byFamily.get(family)?.present === 0,
  ).map(({ family }) => family);
}

function printOutcome(outcome: HoursCompareOutcome, options: HoursCompareOptions): void {
  const { crossCheck, measured, mismatches, problems } = outcome;
  const { range } = measured;
  const { counts } = crossCheck;
  console.log(
    `Comparaison des heures, ${range.first} à ${range.last} : ${range.days} jours, ${range.hours} heures ; ` +
      `gabarit ${measured.template === 'scaffold' ? 'ÉCHAFAUDAGE' : 'de Divinum Officium'}.`,
  );
  printKeys(outcome);
  const alwaysEmpty = listAlwaysEmptyFamilies(outcome);
  if (alwaysEmpty.length > 0) {
    console.log(`Toujours vides dans l'oracle, donc sans preuve : ${alwaysEmpty.join(', ')}.`);
  }
  console.log(
    `Contrôle croisé de Laudes avec l'oracle du calendrier, sur ${counts.days} jours : gagnant ${counts.sameWinner}, ` +
      `autres champs ${counts.sameState}, mémoires ${counts.sameCommemorations} (non dites : ${counts.withoutCommemorations}).`,
  );
  const lines = options.mode === 'update-expected-counts' ? problems : [...problems, ...mismatches];
  const label = options.mode === 'check' ? 'Échec' : 'À voir';
  for (const line of lines.slice(0, MAX_PRINTED_PROBLEMS)) console.log(`${label} : ${line}`);
  if (lines.length > MAX_PRINTED_PROBLEMS) console.log(`… ${lines.length} en tout : summary.json.`);
  if (lines.length === 0) console.log('Aucun problème.');
  else if (mismatches.length > 0) console.log(HOURS_EXPECTED_COUNTS_UPDATE_HINT);
}

/**
 * Lance la commande.
 * @param args Arguments, `--hours` compris.
 * @returns Code de sortie (`LITURGY_EXIT_CODES`).
 */
export function runHoursCompareCommand(args: readonly string[]): number {
  try {
    const options = readHoursCompareOptions(args);
    const outcome = runHoursComparison(options, {
      pinnedCommit: readDivinumOfficiumConfig(DEFAULT_CONTENT_PATHS.divinumOfficiumConfig).commit,
      expected: readHoursExpectedCounts(HOURS_EXPECTED_COUNTS_PATH),
      side: ENGINE_HOURS_SIDE,
    });
    writeReports(outcome, options.output);
    printOutcome(outcome, options);
    if (options.mode === 'update-expected-counts') {
      writeHoursExpectedCounts(HOURS_EXPECTED_COUNTS_PATH, outcome.measured);
      console.log(`${describeRepositoryPath(HOURS_EXPECTED_COUNTS_PATH)} réécrit : relis le diff.`);
    }
    console.log(`Rapports dans ${describeRepositoryPath(options.output)} : summary.json, differences.json.`);
    const failureCount = outcome.problems.length + outcome.mismatches.length;
    return options.mode === 'check' && failureCount > 0
      ? LITURGY_EXIT_CODES.checkFailed
      : LITURGY_EXIT_CODES.success;
  } catch (error) {
    console.error(`Comparaison des heures impossible : ${describeError(error)}`);
    return LITURGY_EXIT_CODES.impossible;
  }
}
