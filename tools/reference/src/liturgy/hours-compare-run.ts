/**
 * Déroulement de `liturgie:comparer -- --hours` : lit les oracles mois après mois, compare les clés actives,
 * mesure la couverture, fait le contrôle croisé avec Laudes, et juge. Sans affichage : `compare-hours.ts`.
 */
import type { HoursCompareOptions, MonthRange } from './hours-command.ts';
import { listMonths } from './hours-command.ts';
import {
  createHoursComparison,
  createHoursCoverage,
  type HoursComparison,
  type HoursCoverage,
  type HoursVigiliaSide,
} from './hours-comparison.ts';
import { createHoursCrossCheck, type HoursCrossCheck } from './hours-cross-check.ts';
import { listHoursCountMismatches, type HoursExpectedCounts } from './hours-expected-counts.ts';
import { HOUR_KEYS, findHourKey, type HourKey } from './hours-keys.ts';
import { describeHoursFileName } from './hours-paths.ts';
import { openHoursOracle, readCalendarOffice, type HoursOracle } from './hours-outputs.ts';
import { describeMissingTemplates } from './hours-template.ts';
import type { OfficeDayLine } from './oracle-line.ts';
import { DEFAULT_ORACLE_OUTPUT_DIRECTORY } from './oracle-paths.ts';

/** Ce dont la comparaison a besoin, en plus des options. */
export type HoursCompareInput = {
  readonly pinnedCommit: string;
  readonly expected: HoursExpectedCounts;
  /** Côté Vigilia, ou `null` : le moteur n'a pas encore d'heures. */
  readonly side: HoursVigiliaSide | null;
};

/** Résultat. */
export type HoursCompareOutcome = {
  readonly measured: HoursExpectedCounts;
  /** Clés comparées. */
  readonly comparedKeys: readonly HourKey[];
  /** Clés déclarées actives, mais suspendues : elles exigent les gabarits. */
  readonly suspendedKeys: readonly HourKey[];
  /** Pourquoi les clés du gabarit sont désactivées, ou `null` si les six gabarits sont là. */
  readonly missingTemplates: string | null;
  /** `null` sans côté Vigilia. */
  readonly comparison: HoursComparison | null;
  readonly coverage: HoursCoverage;
  readonly crossCheck: HoursCrossCheck;
  /** Problèmes de fond, qu'une mise à jour des nombres ne règle pas. */
  readonly problems: readonly string[];
  /** Nombres et empreintes qui diffèrent du fichier ; vide hors de sa plage. */
  readonly mismatches: readonly string[];
};

/** Lit les Laudes du calendrier, une année à la fois. */
function createCalendarReader(directory: string, pinnedCommit: string) {
  const years = new Map<number, Map<string, OfficeDayLine>>();
  return (date: string): OfficeDayLine | undefined => {
    const year = Number(date.slice(0, 4));
    const offices = years.get(year) ?? readCalendarOffice(directory, pinnedCommit, year);
    years.set(year, offices);
    return offices.get(date);
  };
}

/** Clés déclarées, partagées entre comparées et suspendues faute de gabarit. */
function splitDeclaredKeys(expected: HoursExpectedCounts, hasTemplates: boolean) {
  const declared = Object.keys(expected.comparedKeys).flatMap((family) => findHourKey(family) ?? []);
  const isSuspended = ({ definition }: HourKey): boolean => definition.source === 'template' && !hasTemplates;
  return {
    comparedKeys: declared.filter((key) => !isSuspended(key)),
    suspendedKeys: declared.filter(isSuspended),
  };
}

/** Passe unique sur les mois : comparaison, couverture, contrôle croisé, nombre d'heures et de jours. */
function readRange(
  oracle: HoursOracle,
  range: MonthRange,
  keys: readonly HourKey[],
  side: HoursVigiliaSide | null,
  readCalendar: (date: string) => OfficeDayLine | undefined,
) {
  const comparison = side === null ? null : createHoursComparison(keys, side);
  const coverage = createHoursCoverage(HOUR_KEYS);
  const crossCheck = createHoursCrossCheck();
  const dates = new Set<string>();
  let hours = 0;
  for (const month of listMonths(range)) {
    for (const hour of oracle.readMonth(month)) {
      hours++;
      dates.add(hour.date);
      comparison?.add(hour);
      coverage.add(hour);
      if (hour.hour === 'Laudes') crossCheck.add(hour, readCalendar(hour.date));
    }
  }
  return {
    comparison: comparison?.finish() ?? null,
    coverage: coverage.finish(),
    crossCheck: crossCheck.finish(),
    counts: { first: range.first, last: range.last, days: dates.size, hours },
  };
}

function countAttributed(comparison: HoursComparison | null): Record<string, number> {
  const counts = new Map<string, number>();
  for (const id of comparison?.attributed.flatMap(({ decisionIds }) => decisionIds) ?? []) {
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return Object.fromEntries([...counts].sort(([left], [right]) => (left < right ? -1 : 1)));
}

function listOracleFingerprints(oracle: HoursOracle, range: MonthRange): Record<string, string> {
  const names = listMonths(range).map(describeHoursFileName);
  return Object.fromEntries(names.map((name) => [name, oracle.manifest.outputs[name]!.sha256]));
}

/** Écarts sans explication, parties sans clé, contrôle croisé, clé active sans moteur. */
function listProblems(outcome: Omit<HoursCompareOutcome, 'problems' | 'mismatches' | 'measured'>): string[] {
  const { comparison, comparedKeys, coverage, crossCheck } = outcome;
  const problems = crossCheck.problems.map((problem) => `contrôle croisé : ${problem}`);
  for (const [name, count] of coverage.uncoveredParts) {
    problems.push(`${name} : partie rendue ${count} fois par l'oracle, lue par aucune clé.`);
  }
  if (comparison === null && comparedKeys.length > 0) {
    problems.push(
      `${comparedKeys.length} clé(s) active(s), mais le moteur ne calcule pas encore les heures.`,
    );
  }
  for (const { unit } of comparison?.fidelity.differences ?? []) {
    problems.push(`${unit} : écart de fidélité (aucun classement n'existe encore pour les heures).`);
  }
  for (const { difference, decisionIds } of comparison?.attributed ?? []) {
    if (decisionIds.length === 0) problems.push(`${difference.unit} : écart des réglages sans décision.`);
  }
  return problems;
}

/**
 * Compare les heures.
 * @param options Options de la ligne de commande.
 * @param input Commit, nombres attendus, côté Vigilia.
 * @throws Error en français si un oracle manque ou n'est pas valable.
 */
export function runHoursComparison(
  options: HoursCompareOptions,
  input: HoursCompareInput,
): HoursCompareOutcome {
  const { expected, pinnedCommit, side } = input;
  const range = options.range ?? expected.range;
  const oracle = openHoursOracle(options.hoursOracle, pinnedCommit, range);
  const { template, platform, divinumOfficiumCommit } = oracle.manifest.cacheKey;
  const { comparedKeys, suspendedKeys } = splitDeclaredKeys(expected, template.state === 'divinum-officium');
  const readCalendar = createCalendarReader(options.oracle ?? DEFAULT_ORACLE_OUTPUT_DIRECTORY, pinnedCommit);
  const result = readRange(oracle, range, comparedKeys, side, readCalendar);
  const { comparison, coverage, crossCheck } = result;
  const measured: HoursExpectedCounts = {
    range: result.counts,
    template: template.state,
    policies: expected.policies,
    comparedKeys: expected.comparedKeys,
    keys: Object.fromEntries(comparison?.fidelity.countsByFamily ?? []),
    attributedDifferences: countAttributed(comparison),
    crossCheck: crossCheck.counts,
    oracleFingerprints: { platform, divinumOfficiumCommit, outputs: listOracleFingerprints(oracle, range) },
  };
  const missingTemplates = describeMissingTemplates(template);
  const outcome = { comparedKeys, suspendedKeys, missingTemplates, comparison, coverage, crossCheck };
  const isExpectedRange = range.first === expected.range.first && range.last === expected.range.last;
  const mismatches = isExpectedRange ? listHoursCountMismatches(expected, measured) : [];
  return { ...outcome, measured, problems: listProblems(outcome), mismatches };
}
