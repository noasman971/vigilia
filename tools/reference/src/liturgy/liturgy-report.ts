/**
 * Rapports de la comparaison liturgique, dans `.cache/reference/liturgy/` (jamais versionnés) :
 * - `summary.json` : chiffres, clés et raisons d'échec, sans texte liturgique ;
 * - `differences.json` : chaque écart, avec les valeurs ; un texte des propres y figure normalisé et
 *   par son empreinte ;
 * - `report.md` : le même, à lire (extraits des textes autour du premier caractère différent) ;
 * - `liturgy-expected-counts.measured.json` : avec un jugement, les nombres mesurés, au format du
 *   fichier versionné, sans texte (ôté après une variante, qui n'en mesure pas).
 *
 * La console n'affiche que des chiffres et des unités.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  KEY_FAMILIES,
  isOrdinaryFamily,
  isProperFamily,
  isTextFamily,
  type ComparableValue,
  type KeyFamily,
} from './comparable-day.ts';
import type { UnitOutcome } from './compare-days.ts';
import type { LiturgyComparisonResult, PassResult } from './liturgy-comparison.ts';
import type { LiturgyVerdict } from './liturgy-check.ts';
import { recordComparableValue } from './liturgy-classifications.ts';
import { writeLiturgyExpectedCounts } from './liturgy-expected-counts.ts';
import { MEASURED_LITURGY_COUNTS_FILE_NAME } from './oracle-paths.ts';
import { locateFirstDifference } from '../normalization.ts';
import type { DatabaseSchemaState } from './r1-pending.ts';

/** Contexte d'une exécution, noté dans les rapports. */
export type LiturgyRunContext = {
  generatedAt: string;
  mode: 'check' | 'report' | 'update-expected-counts' | 'policy' | 'decision';
  divinumOfficiumCommit: string;
  databaseLabel: string;
  database: DatabaseSchemaState;
  oracleLabel: string;
  platform: string;
  referencePlatform: string;
  excludedDates: readonly string[];
  vigiliaSide: string;
  activeFamilies: readonly KeyFamily[];
  durationSeconds: number;
  impactFile: string | null;
};

function describePass(pass: PassResult) {
  return {
    role: pass.pass.role,
    policy: pass.pass.settings.policy,
    overrides: pass.pass.settings.overrides,
    countsByFamily: Object.fromEntries(pass.countsByFamily),
    differenceCount: pass.differences.length,
  };
}

/** Unités non comparées, par famille inactive : une par date (office) ou par messe. */
function countNotCompared(
  comparison: LiturgyComparisonResult,
  active: readonly KeyFamily[],
): Record<string, number> {
  return Object.fromEntries(
    KEY_FAMILIES.filter((family) => !active.includes(family)).map((family) => [
      family,
      family.startsWith('horas.') ? comparison.range.days : comparison.range.masses,
    ]),
  );
}

function describeTemporalSubstitutions(verdict: LiturgyVerdict | null): string {
  const check = verdict?.temporalSubstitutions;
  if (check === undefined) return 'non contrôlés (variante)';
  if (check.table === null) return `table absente (schéma 1, garde R1), ${check.oracle} lus par l'oracle`;
  return `${check.table} en base, ${check.oracle} lus par l'oracle, ${check.identical} identiques`;
}

/** Écarts attribués de la passe des réglages, par catégorie (`owner-decision`, `documented-choice`). */
function countByCategory(verdict: LiturgyVerdict): Record<string, number> {
  const counts: Record<string, number> = { 'owner-decision': 0, 'documented-choice': 0 };
  for (const item of verdict.attributed) if (item.category !== null) counts[item.category]! += 1;
  return counts;
}

/**
 * Résumé sans texte (`summary.json`).
 * @param context Contexte de l'exécution.
 * @param comparison Résultat de la comparaison.
 * @param verdict Jugement (`null` pour une variante).
 */
export function buildLiturgySummary(
  context: LiturgyRunContext,
  comparison: LiturgyComparisonResult,
  verdict: LiturgyVerdict | null,
) {
  return {
    schema: 1,
    ...context,
    range: comparison.range,
    notCompared: countNotCompared(comparison, context.activeFamilies),
    passes: comparison.passes.map(describePass),
    laudesEqualsMass: comparison.laudesEqualsMass,
    pendingR1: verdict?.pendingR1 ?? null,
    temporalSubstitutions: verdict?.temporalSubstitutions ?? null,
    decisionDisagreements: verdict?.measured.decisionDisagreements ?? null,
    unmeasuredDecisions: verdict?.unmeasuredDecisions ?? null,
    attributedSettingsDifferences: verdict === null ? null : countByCategory(verdict),
    unattributedSettingsDifferences:
      verdict?.attributed.filter((item) => item.decisionIds.length === 0).length ?? null,
    mismatches: verdict?.mismatches ?? [],
    problems: verdict?.problems ?? [],
    warnings: verdict?.warnings ?? [],
  };
}

/** Un écart pour `differences.json` : valeurs, et empreintes des textes. */
function describeOutcome(outcome: UnitOutcome) {
  return {
    unit: outcome.unit,
    family: outcome.family,
    referenceValue: outcome.referenceValue,
    vigiliaValue: outcome.vigiliaValue,
    recordedReferenceValue: recordComparableValue(outcome.family, outcome.referenceValue),
    recordedVigiliaValue: recordComparableValue(outcome.family, outcome.vigiliaValue),
  };
}

/**
 * Détail des écarts (`differences.json`), textes compris.
 * @param comparison Résultat de la comparaison.
 * @param verdict Jugement (`null` pour une variante).
 */
export function buildLiturgyDifferences(comparison: LiturgyComparisonResult, verdict: LiturgyVerdict | null) {
  return {
    schema: 1,
    fidelity:
      verdict?.fidelity.differences.map((item) => ({
        ...describeOutcome(item.outcome),
        category: item.category,
        classification: item.classification,
      })) ?? null,
    staleClassifications: verdict?.fidelity.stale ?? [],
    settings:
      verdict?.attributed.map((item) => ({
        ...describeOutcome(item.outcome),
        decisionIds: item.decisionIds,
        category: item.category,
      })) ?? null,
    passes: comparison.passes.map((pass) => ({
      role: pass.pass.role,
      policy: pass.pass.settings.policy,
      differences: pass.differences.map(describeOutcome),
    })),
  };
}

function formatValue(family: KeyFamily, value: ComparableValue): string {
  return isTextFamily(family) ? String(recordComparableValue(family, value)) : JSON.stringify(value);
}

function renderOutcomeLine(outcome: UnitOutcome, label: string): string[] {
  const lines = [
    `- \`${outcome.unit}\` (${label}) : DO ${formatValue(outcome.family, outcome.referenceValue)}, ` +
      `Vigilia ${formatValue(outcome.family, outcome.vigiliaValue)}`,
  ];
  if (isOrdinaryFamily(outcome.family)) {
    lines.push(`  - DO : « ${outcome.referenceValue} »`, `  - Vigilia : « ${outcome.vigiliaValue} »`);
  } else if (
    typeof outcome.referenceValue === 'string' &&
    typeof outcome.vigiliaValue === 'string' &&
    isProperFamily(outcome.family)
  ) {
    const location = locateFirstDifference(outcome.vigiliaValue, outcome.referenceValue);
    lines.push(`  - DO : « ${location.referenceExcerpt} »`, `  - Vigilia : « ${location.vigiliaExcerpt} »`);
  }
  return lines;
}

function renderCountsTable(comparison: LiturgyComparisonResult): string[] {
  const lines = [
    '| Passe | Famille | Identiques | Aux lignes vides près | Différents |',
    '|---|---|---|---|---|',
  ];
  for (const pass of comparison.passes) {
    for (const [family, counts] of pass.countsByFamily) {
      lines.push(
        `| ${pass.pass.role} (${pass.pass.settings.policy}) | \`${family}\` | ${counts.identical} | ${counts.identicalModuloBlankLines} | ${counts.different} |`,
      );
    }
  }
  return lines.length === 2 ? ['Aucune clé comparée : `comparedKeys` est vide.'] : lines;
}

/**
 * Rapport à lire (`report.md`).
 * @param context Contexte de l'exécution.
 * @param comparison Résultat de la comparaison.
 * @param verdict Jugement (`null` pour une variante).
 */
export function renderLiturgyMarkdown(
  context: LiturgyRunContext,
  comparison: LiturgyComparisonResult,
  verdict: LiturgyVerdict | null,
): string {
  const lines = [
    '# Comparaison liturgique avec Divinum Officium',
    '',
    `- Date : ${context.generatedAt} ; mode : ${context.mode} ; ${context.durationSeconds} s.`,
    `- Divinum Officium : ${context.divinumOfficiumCommit} ; oracle : ${context.oracleLabel} (${context.platform}).`,
    `- Base : ${context.databaseLabel} (version ${context.database.userVersion}) ; côté Vigilia : ${context.vigiliaSide}.`,
    `- Jours ${comparison.range.days}, messes ${comparison.range.masses}, sections des propres lues dans l'oracle ${comparison.range.properSections}.`,
    `- Laudes = messe 1 : ${comparison.laudesEqualsMass} jours ; pendingR1 : ${verdict?.pendingR1 ?? '—'}.`,
    `- Remplacements du temporal : ${describeTemporalSubstitutions(verdict)}.`,
    `- Décisions non mesurées (point de décision pas encore écrit) : ${describeUnmeasured(verdict)}.`,
    '',
    ...renderCountsTable(comparison),
    '',
    '## Écarts',
    '',
    ...renderDifferenceLines(comparison, verdict),
    '',
    '## Raisons d’échec de `--check`',
    '',
    ...renderProblemLines(verdict),
  ];
  return `${lines.join('\n')}\n`;
}

/** Écarts : passe de fidélité et écarts propres aux réglages ; pour une variante, chaque passe. */
function renderDifferenceLines(
  comparison: LiturgyComparisonResult,
  verdict: LiturgyVerdict | null,
): string[] {
  const lines =
    verdict === null
      ? comparison.passes.flatMap((pass) =>
          pass.differences.flatMap((outcome) => renderOutcomeLine(outcome, pass.pass.role)),
        )
      : [
          ...verdict.fidelity.differences.flatMap((item) =>
            renderOutcomeLine(item.outcome, `fidélité, ${item.category}`),
          ),
          ...verdict.attributed.flatMap((item) => renderOutcomeLine(item.outcome, describeAttribution(item))),
        ];
  return lines.length === 0 ? ['Aucun écart.'] : lines;
}

function describeUnmeasured(verdict: LiturgyVerdict | null): string {
  if (verdict === null) return 'sans objet (variante)';
  return verdict.unmeasuredDecisions.length === 0 ? 'aucune' : String(verdict.unmeasuredDecisions.length);
}

/** Étiquette d'un écart de la passe des réglages : catégorie et décisions, ou « sans décision ». */
function describeAttribution(item: LiturgyVerdict['attributed'][number]): string {
  return item.category === null
    ? 'réglages, sans décision'
    : `réglages, ${item.category} : ${item.decisionIds.join(', ')}`;
}

function renderProblemLines(verdict: LiturgyVerdict | null): string[] {
  if (verdict === null) return ['- (sans objet : variante)'];
  const lines = [...verdict.problems, ...verdict.warnings.map((warning) => `avertissement : ${warning}`)];
  return lines.length === 0 ? ['- Aucune.'] : lines.map((line) => `- ${line}`);
}

/**
 * Écrit les trois rapports et, avec un jugement, les nombres mesurés
 * (`liturgy-expected-counts.measured.json`, sans texte).
 * @param directory Dossier des rapports (créé au besoin).
 * @param context Contexte de l'exécution.
 * @param comparison Résultat de la comparaison.
 * @param verdict Jugement (`null` pour une variante).
 */
export function writeLiturgyReports(
  directory: string,
  context: LiturgyRunContext,
  comparison: LiturgyComparisonResult,
  verdict: LiturgyVerdict | null,
): void {
  mkdirSync(directory, { recursive: true });
  const write = (name: string, value: unknown) =>
    writeFileSync(join(directory, name), `${JSON.stringify(value, null, 2)}\n`);
  write('summary.json', buildLiturgySummary(context, comparison, verdict));
  write('differences.json', buildLiturgyDifferences(comparison, verdict));
  writeFileSync(join(directory, 'report.md'), renderLiturgyMarkdown(context, comparison, verdict));
  const measuredPath = join(directory, MEASURED_LITURGY_COUNTS_FILE_NAME);
  if (verdict !== null) writeLiturgyExpectedCounts(measuredPath, verdict.measured);
  else rmSync(measuredPath, { force: true });
}
