/**
 * Jugement d'une comparaison liturgique (ADR 0008, sections 7.5, 8.7 et 8.8) : classement des écarts
 * de la passe de fidélité (fichier, puis garde R1), attribution des écarts de la passe des réglages,
 * nombres mesurés au format de `liturgy-expected-counts.json`, contrôle croisé des remplacements du
 * temporal, et raisons d'échec de `--check`. Les contrôles qui lisent le registre des décisions sont
 * dans `decision-checks.ts` (lot P08).
 */
import { isInformativeFamily, type KeyFamily } from './comparable-day.ts';
import type { TemporalSubstitutionsCheck } from './check-temporal-substitutions.ts';
import type { TransferTablesCounts } from './check-transfer-tables.ts';
import {
  categorizeDifferences,
  checkDisagreementDays,
  listClassificationDecisionProblems,
  listDecisionTraceProblems,
  measureDecisionDisagreements,
  type CategorizedDifference,
  type DecisionMeasurement,
} from './decision-checks.ts';
import { attributeSettingsDifferences } from './decision-disagreements.ts';
import type { DecisionRegisterView } from './decision-register-view.ts';
import type { LiturgyComparisonResult, PassResult } from './liturgy-comparison.ts';
import {
  applyLiturgyClassifications,
  type AutomaticClassification,
  type LiturgyClassificationOutcome,
  type LiturgyClassifications,
} from './liturgy-classifications.ts';
import {
  LITURGY_EXPECTED_COUNTS_UPDATE_HINT,
  compareLiturgyExpectedCounts,
  describeLiturgyExpectedCountMismatch,
  type FamilyCounts,
  type LiturgyExpectedCountMismatch,
  type LiturgyExpectedCounts,
} from './liturgy-expected-counts.ts';
import {
  R1_PENDING_REASON,
  describeR1Evidence,
  listR1GuardProblems,
  type DatabaseSchemaState,
} from './r1-pending.ts';

/** Ce que le jugement doit savoir, en plus de la comparaison. */
export type LiturgyCheckInput = {
  comparison: LiturgyComparisonResult;
  classifications: LiturgyClassifications;
  expected: LiturgyExpectedCounts;
  schemaState: DatabaseSchemaState;
  /** Plateforme de l'oracle lu (`win32-x64`, `linux-x64`…). */
  platform: string;
  /**
   * Jours dépendant de la plateforme ôtés de la comparaison (plateforme autre que la référence ; vide
   * sur la référence). Les nombres qui dépendent des jours ne peuvent plus égaler ceux de la
   * référence, et les classements de ces jours ne peuvent plus être confrontés à un écart : les uns et
   * les autres deviennent des avertissements. Empreintes, tables et autres classements restent contrôlés.
   */
  excludedDates: ReadonlySet<string>;
  divinumOfficiumCommit: string;
  transferTables: TransferTablesCounts;
  /** Table de la base face aux lignes 1960 de `Generale.txt` lues par l'oracle (ADR 0008, section 8.8). */
  temporalSubstitutions: TemporalSubstitutionsCheck;
  /** Registre des décisions (ADR 0008, section 7.5). */
  decisions: DecisionRegisterView;
};

/** Résultat du jugement. */
export type LiturgyVerdict = {
  fidelity: LiturgyClassificationOutcome;
  pendingR1: number;
  /** Écarts de la passe des réglages absents de la passe de fidélité, avec leurs décisions et leur catégorie. */
  attributed: CategorizedDifference[];
  /** Décisions à `disagreesOn` non nul dont le point de décision n'est pas écrit : non mesurées. */
  unmeasuredDecisions: string[];
  measured: LiturgyExpectedCounts;
  mismatches: LiturgyExpectedCountMismatch[];
  /** Raisons d'échec de `--check`, une phrase chacune, sans texte liturgique (toutes). */
  problems: string[];
  /** Celles qui viennent des nombres attendus (réglées par `--update-expected-counts`). */
  countProblems: string[];
  /** Avertissements (jours ôtés hors de la plateforme de référence). */
  warnings: string[];
  temporalSubstitutions: TemporalSubstitutionsCheck;
};

function findPass(comparison: LiturgyComparisonResult, role: PassResult['pass']['role']): PassResult {
  const pass = comparison.passes.find((item) => item.pass.role === role);
  if (pass === undefined) throw new Error(`Passe « ${role} » absente : le jugement demande les deux passes.`);
  return pass;
}

function classifyFidelity(input: LiturgyCheckInput, fidelity: PassResult): LiturgyClassificationOutcome {
  const isGuardActive = !input.schemaState.hasTemporalSubstitutions;
  return applyLiturgyClassifications(
    fidelity.differences,
    input.classifications,
    (outcome): AutomaticClassification | null => {
      const cited = isGuardActive ? (input.comparison.r1Citations.get(outcome.unit) ?? []) : [];
      if (cited.length === 0) return null;
      return { category: 'vigilia-bug', reason: R1_PENDING_REASON, evidence: cited.map(describeR1Evidence) };
    },
    input.excludedDates,
  );
}

/** Avertissement : classements des jours ôtés, non contrôlés sur cette plateforme. */
function describeSkippedClassifications(input: LiturgyCheckInput, skipped: readonly string[]): string[] {
  if (skipped.length === 0) return [];
  return [
    `${skipped.length} classement(s) non contrôlé(s) : jours dépendant de la plateforme ôtés sous ${input.platform} ` +
      `(référence ${input.expected.oracleFingerprints.platform}) ; contrôlés sur la référence.`,
    ...skipped.map((unit) => `classement non contrôlé : ${unit}`),
  ];
}

function measureFamilyCounts(
  fidelity: PassResult,
  outcome: LiturgyClassificationOutcome,
  family: KeyFamily,
): FamilyCounts {
  const counts = fidelity.countsByFamily.get(family) ?? {
    identical: 0,
    identicalModuloBlankLines: 0,
    different: 0,
  };
  const classified = outcome.differences.filter(
    (item) => item.outcome.family === family && item.category !== 'unclassified',
  ).length;
  return { ...counts, classified };
}

function sortRecord<T>(record: Record<string, T>): Record<string, T> {
  return Object.fromEntries(
    Object.entries(record).sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0)),
  );
}

function measureCounts(
  input: LiturgyCheckInput,
  passes: { fidelity: PassResult; settings: PassResult },
  outcome: LiturgyClassificationOutcome,
  decisions: DecisionMeasurement,
): LiturgyExpectedCounts {
  const { comparison, expected } = input;
  const families = Object.keys(expected.comparedKeys) as KeyFamily[];
  return {
    range: { first: expected.range.first, last: expected.range.last, ...comparison.range },
    policies: { fidelity: 'divinum-officium', settings: 'current' },
    comparedKeys: expected.comparedKeys,
    keys: Object.fromEntries(
      families.map((family) => [family, measureFamilyCounts(passes.fidelity, outcome, family)]),
    ),
    oracleConsistency: { laudesEqualsMass: comparison.laudesEqualsMass },
    decisionDisagreements: decisions.counts,
    pendingR1: outcome.differences.filter((item) => item.isAutomatic).length,
    oracleFingerprints: {
      platform: input.platform,
      divinumOfficiumCommit: input.divinumOfficiumCommit,
      outputs: sortRecord(comparison.fingerprints),
    },
    platformDependentDays: expected.platformDependentDays,
    transferTables: input.transferTables,
  };
}

/** Feuilles toujours contrôlées, même quand des jours sont ôtés (elles ne dépendent pas des jours). */
const DATE_INDEPENDENT_LEAVES =
  /^(?:oracleFingerprints|transferTables|comparedKeys|platformDependentDays|policies)\./u;

function describeMismatches(
  input: LiturgyCheckInput,
  mismatches: readonly LiturgyExpectedCountMismatch[],
): { problems: string[]; warnings: string[] } {
  const isWarning = (name: string) => input.excludedDates.size > 0 && !DATE_INDEPENDENT_LEAVES.test(name);
  const describe = (mismatch: LiturgyExpectedCountMismatch) =>
    `nombre attendu différent : ${describeLiturgyExpectedCountMismatch(mismatch)}`;
  const failing = mismatches.filter((mismatch) => !isWarning(mismatch.name));
  const reference = input.expected.oracleFingerprints.platform;
  const hint =
    failing.some((mismatch) => mismatch.name.startsWith('oracleFingerprints.')) &&
    input.platform !== reference
      ? `empreintes de l'oracle mesurées sous ${input.platform}, référence ${reference} : ` +
        'suivre la procédure de l’ADR 0008, section 8.9 (liturgie:oracle -- --compare-fingerprints).'
      : LITURGY_EXPECTED_COUNTS_UPDATE_HINT;
  const warned = mismatches.filter((mismatch) => isWarning(mismatch.name));
  return {
    problems: failing.length === 0 ? [] : [...failing.map(describe), hint],
    warnings:
      warned.length === 0
        ? []
        : [
            `${warned.length} nombre(s) non contrôlé(s) : jours dépendant de la plateforme ôtés sous ${input.platform} ` +
              `(référence ${reference}).`,
            ...warned.map(describe),
          ],
  };
}

function listClassificationProblems(outcome: LiturgyClassificationOutcome): string[] {
  const unclassified = outcome.differences.filter(
    (item) => item.category === 'unclassified' && !isInformativeFamily(item.outcome.family),
  );
  return [
    ...unclassified.map((item) => `écart non classé (passe de fidélité) : ${item.outcome.unit}`),
    ...outcome.stale.map((stale) => `classement périmé (${stale.reason}) : ${stale.unit}`),
  ];
}

/** Raisons d'échec et avertissements qui viennent des décisions (ADR 0008, sections 7.5 et 8.7). */
function judgeDecisions(
  input: LiturgyCheckInput,
  passes: { fidelity: PassResult; settings: PassResult },
  attributed: readonly CategorizedDifference[],
): { problems: string[]; warnings: string[] } {
  const traces = { fidelity: passes.fidelity.tracesByDate, settings: passes.settings.tracesByDate };
  const days = checkDisagreementDays(input.decisions, traces, {
    first: input.expected.range.first,
    last: input.expected.range.last,
    excludedDates: input.excludedDates,
  });
  const unattributed = attributed.filter(
    (item) => item.decisionIds.length === 0 && !isInformativeFamily(item.outcome.family),
  );
  return {
    problems: [
      ...unattributed.map(
        (item) => `écart des réglages sans décision (passe current) : ${item.outcome.unit}`,
      ),
      ...listDecisionTraceProblems(input.decisions, traces),
      ...days.problems,
      ...listClassificationDecisionProblems(input.decisions, input.classifications),
    ],
    warnings: days.warnings,
  };
}

/** Écarts propres à la passe des réglages, avec leurs décisions et leur catégorie. */
function attributeSettingsPass(
  input: LiturgyCheckInput,
  passes: { fidelity: PassResult; settings: PassResult },
): CategorizedDifference[] {
  const { settings, fidelity } = passes;
  const attributed = attributeSettingsDifferences(
    settings.differences,
    fidelity.differences,
    settings.tracesByDate,
  );
  return categorizeDifferences(input.decisions, attributed);
}

/**
 * Juge une comparaison faite avec les deux passes (fidélité et réglages).
 * @param input Comparaison, classements, nombres attendus, état de la base, plateforme, registre.
 */
export function judgeLiturgyComparison(input: LiturgyCheckInput): LiturgyVerdict {
  const passes = {
    fidelity: findPass(input.comparison, 'fidelity'),
    settings: findPass(input.comparison, 'settings'),
  };
  const fidelity = classifyFidelity(input, passes.fidelity);
  const attributed = attributeSettingsPass(input, passes);
  // Jours de désaccord comptés sur la passe de fidélité, comme le registre (checkDisagreementDays).
  const decisions = measureDecisionDisagreements(input.decisions, passes.fidelity.tracesByDate, attributed);
  const measured = measureCounts(input, passes, fidelity, decisions);
  const mismatches = compareLiturgyExpectedCounts(input.expected, measured);
  const described = describeMismatches(input, mismatches);
  const judged = judgeDecisions(input, passes, attributed);
  const problems = [
    ...listClassificationProblems(fidelity),
    ...judged.problems,
    ...listR1GuardProblems(input.schemaState, measured.pendingR1),
    ...input.temporalSubstitutions.problems,
    ...described.problems,
  ];
  return {
    fidelity,
    pendingR1: measured.pendingR1,
    attributed,
    unmeasuredDecisions: decisions.unmeasured,
    measured,
    mismatches,
    problems,
    countProblems: described.problems,
    warnings: [
      ...described.warnings,
      ...judged.warnings,
      ...describeSkippedClassifications(input, fidelity.skipped),
    ],
    temporalSubstitutions: input.temporalSubstitutions,
  };
}
