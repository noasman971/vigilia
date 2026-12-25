/**
 * Exécution de la comparaison liturgique (ADR 0008, sections 7.5 et 8.7 à 8.9) : lit les fichiers
 * versionnés, contrôle l'oracle et la base, compare, juge, écrit les rapports (et, selon le mode, les
 * nombres attendus ou un rapport d'impact). L'affichage est laissé au point d'entrée.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { formatBuiltAt } from '@vigilia/content-builder';
import { describeRepositoryPath } from '../paths.ts';
import {
  checkTemporalSubstitutions,
  readDatabaseTemporalSubstitutions,
} from './check-temporal-substitutions.ts';
import { checkTransferTables, readOracleTransferTables } from './check-transfer-tables.ts';
import {
  ENGINE_DECISION_REGISTER,
  describeDecisionOptionProblem,
  type DecisionRegisterView,
} from './decision-register-view.ts';
import { isOrdinaryFamily } from './comparable-day.ts';
import type { LiturgyCommandOptions } from './liturgy-command.ts';
import { judgeLiturgyComparison, type LiturgyVerdict } from './liturgy-check.ts';
import { readLiturgyClassifications } from './liturgy-classifications.ts';
import {
  runLiturgyComparison,
  type ComparisonPass,
  type LiturgyComparisonResult,
} from './liturgy-comparison.ts';
import {
  listActiveFamilies,
  readLiturgyExpectedCounts,
  writeLiturgyExpectedCounts,
  type LiturgyExpectedCounts,
} from './liturgy-expected-counts.ts';
import { writeLiturgyReports, type LiturgyRunContext } from './liturgy-report.ts';
import { buildImpactReport, writeImpactReport, type ImpactVariant } from './impact-report.ts';
import { DEFAULT_ORACLE_YEARS } from './oracle-command.ts';
import { readComparedOracleManifest } from './oracle-outputs.ts';
import { LITURGY_IMPACT_DIRECTORY_NAME, MEASURED_LITURGY_COUNTS_FILE_NAME } from './oracle-paths.ts';
import {
  isR1GuardActive,
  readDatabaseSchemaStateFile,
  readOracleTemporalSubstitutions,
  type DatabaseSchemaState,
} from './r1-pending.ts';
import type { VigiliaSide } from './vigilia-side.ts';

/** Ce que l'exécution prend hors des options : fichiers versionnés, commit épinglé, côté Vigilia. */
export type LiturgyRunEnvironment = {
  pinnedCommit: string;
  classificationsPath: string;
  expectedCountsPath: string;
  side: VigiliaSide;
  /** Registre des décisions ; par défaut, celui du moteur (les tests en passent un factice). */
  decisions?: DecisionRegisterView;
};

function readDecisions(environment: LiturgyRunEnvironment): DecisionRegisterView {
  return environment.decisions ?? ENGINE_DECISION_REGISTER;
}

/** `--decision id=option` : décision et option du registre, point de décision écrit ; sinon, code 2. */
function checkDecisionOption(options: LiturgyCommandOptions, environment: LiturgyRunEnvironment): void {
  if (options.mode !== 'decision') return;
  const { decisionId, option } = options.decision!;
  const problem = describeDecisionOptionProblem(readDecisions(environment), decisionId, option);
  if (problem !== null) throw new Error(`--decision ${decisionId}=${option} : ${problem}.`);
}

/** Issue d'une exécution menée à son terme. */
export type LiturgyRunOutcome = {
  context: LiturgyRunContext;
  comparison: LiturgyComparisonResult;
  /** Jugement des deux passes ; `null` pour une variante (`--policy`, `--decision`). */
  verdict: LiturgyVerdict | null;
  /** Rapport d'impact écrit, ou `null`. */
  impactPath: string | null;
  /** Vrai si `liturgy-expected-counts.json` a été réécrit. */
  hasWrittenExpectedCounts: boolean;
};

/**
 * Nombres de départ quand le fichier n'existe pas encore (`--update-expected-counts` seulement) :
 * 2020-2050, aucune clé active, aucun jour dépendant de la plateforme.
 */
function createInitialExpectedCounts(pinnedCommit: string, platform: string): LiturgyExpectedCounts {
  return {
    range: {
      first: `${DEFAULT_ORACLE_YEARS.first}-01-01`,
      last: `${DEFAULT_ORACLE_YEARS.last}-12-31`,
      days: 0,
      masses: 0,
      properSections: 0,
    },
    policies: { fidelity: 'divinum-officium', settings: 'current' },
    comparedKeys: {},
    keys: {},
    oracleConsistency: { laudesEqualsMass: 0 },
    decisionDisagreements: {},
    pendingR1: 0,
    oracleFingerprints: { platform, divinumOfficiumCommit: pinnedCommit, outputs: {} },
    platformDependentDays: {},
    transferTables: { tables: 0, compared: 0, identical: 0 },
  };
}

/** Nombres attendus ; `null` si le fichier n'existe pas encore et que le mode le réécrit. */
function readExpected(
  options: LiturgyCommandOptions,
  environment: LiturgyRunEnvironment,
): LiturgyExpectedCounts | null {
  const isMissing = !existsSync(environment.expectedCountsPath);
  if (isMissing && options.mode === 'update-expected-counts') return null;
  return readLiturgyExpectedCounts(environment.expectedCountsPath);
}

function listYears(expected: LiturgyExpectedCounts): number[] {
  const first = Number(expected.range.first.slice(0, 4));
  const last = Number(expected.range.last.slice(0, 4));
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

/**
 * Lit l'état de la base comparée, et contrôle son commit de Divinum Officium.
 * @param base Chemin de la base.
 * @param pinnedCommit Commit épinglé.
 * @throws Error en français si la base vient d'un autre commit.
 */
export function readComparedDatabase(base: string, pinnedCommit: string): DatabaseSchemaState {
  const state = readDatabaseSchemaStateFile(base);
  if (state.divinumOfficiumCommit !== pinnedCommit) {
    throw new Error(
      `Base ${describeRepositoryPath(base)} construite depuis le commit ${state.divinumOfficiumCommit ?? 'inconnu'} ` +
        `de Divinum Officium (épinglé : ${pinnedCommit}). Lance « npm run contenu:construire ».`,
    );
  }
  return state;
}

/** Passes de chaque mode (ADR 0008, section 7.5). */
function listPasses(options: LiturgyCommandOptions): ComparisonPass[] {
  const settings: ComparisonPass = { role: 'settings', settings: { policy: 'current', overrides: {} } };
  if (options.mode === 'policy') {
    return [settings, { role: 'variant', settings: { policy: options.policy!, overrides: {} } }];
  }
  if (options.mode === 'decision') {
    const { decisionId, option } = options.decision!;
    return [
      settings,
      { role: 'variant', settings: { policy: 'current', overrides: { [decisionId]: option } } },
    ];
  }
  return [{ role: 'fidelity', settings: { policy: 'divinum-officium', overrides: {} } }, settings];
}

function describeVariant(options: LiturgyCommandOptions): ImpactVariant | null {
  if (options.mode === 'policy') return { kind: 'policy', policy: options.policy! };
  if (options.mode === 'decision') return { kind: 'decision', ...options.decision! };
  return null;
}

/** Ce que l'exécution a lu avant de comparer. */
type PreparedRun = {
  expected: LiturgyExpectedCounts;
  database: DatabaseSchemaState;
  platform: string;
  excludedDates: string[];
};

function prepareRun(options: LiturgyCommandOptions, environment: LiturgyRunEnvironment): PreparedRun {
  checkDecisionOption(options, environment);
  const stored = readExpected(options, environment);
  const initial = stored ?? createInitialExpectedCounts(environment.pinnedCommit, '');
  const { platform } = readComparedOracleManifest(
    options.oracle,
    listYears(initial),
    environment.pinnedCommit,
    listActiveFamilies(initial).some(isOrdinaryFamily),
  ).cacheKey;
  const expected = stored ?? createInitialExpectedCounts(environment.pinnedCommit, platform);
  const isReferencePlatform = platform === expected.oracleFingerprints.platform;
  const excludedDates = isReferencePlatform ? [] : Object.keys(expected.platformDependentDays).sort();
  if (options.mode === 'update-expected-counts' && excludedDates.length > 0) {
    throw new Error(
      `--update-expected-counts sous ${platform} avec des jours dépendant de la plateforme : ` +
        `mets à jour sous la plateforme de référence (${expected.oracleFingerprints.platform}). ` +
        `En CI, recopie le fichier ${MEASURED_LITURGY_COUNTS_FILE_NAME} écrit dans le journal du job ` +
        '« Liturgie » (ADR 0008, section 8.9).',
    );
  }
  return {
    expected,
    database: readComparedDatabase(options.base, environment.pinnedCommit),
    platform,
    excludedDates,
  };
}

function compare(options: LiturgyCommandOptions, environment: LiturgyRunEnvironment, prepared: PreparedRun) {
  return runLiturgyComparison({
    oracleDirectory: options.oracle,
    years: listYears(prepared.expected),
    activeFamilies: new Set(listActiveFamilies(prepared.expected)),
    passes: listPasses(options),
    side: environment.side,
    fingerprintExcludedDates: new Set(Object.keys(prepared.expected.platformDependentDays)),
    excludedDates: new Set(prepared.excludedDates),
    r1Substitutions: isR1GuardActive(prepared.database)
      ? readOracleTemporalSubstitutions(options.oracle)
      : null,
  });
}

function judge(
  options: LiturgyCommandOptions,
  environment: LiturgyRunEnvironment,
  prepared: PreparedRun,
  comparison: LiturgyComparisonResult,
): LiturgyVerdict | null {
  if (options.mode === 'policy' || options.mode === 'decision') return null;
  return judgeLiturgyComparison({
    comparison,
    classifications: readLiturgyClassifications(environment.classificationsPath),
    expected: prepared.expected,
    schemaState: prepared.database,
    platform: prepared.platform,
    excludedDates: new Set(prepared.excludedDates),
    divinumOfficiumCommit: environment.pinnedCommit,
    transferTables: checkTransferTables(readOracleTransferTables(options.oracle)),
    temporalSubstitutions: checkTemporalSubstitutions(
      readDatabaseTemporalSubstitutions(options.base),
      readOracleTemporalSubstitutions(options.oracle),
    ),
    decisions: readDecisions(environment),
  });
}

function writeImpact(options: LiturgyCommandOptions, comparison: LiturgyComparisonResult): string | null {
  const variant = describeVariant(options);
  if (variant === null) return null;
  const report = buildImpactReport(variant, comparison.impact ?? []);
  return writeImpactReport(join(options.output, LITURGY_IMPACT_DIRECTORY_NAME), report);
}

/**
 * Lance la comparaison selon le mode, écrit les rapports.
 * @param options Options de la ligne de commande.
 * @param environment Fichiers versionnés, commit épinglé, côté Vigilia.
 * @throws Error en français si la comparaison est impossible (code 2).
 */
export function runLiturgyCommand(
  options: LiturgyCommandOptions,
  environment: LiturgyRunEnvironment,
): LiturgyRunOutcome {
  const startedAt = Date.now();
  const prepared = prepareRun(options, environment);
  const comparison = compare(options, environment, prepared);
  const verdict = judge(options, environment, prepared, comparison);
  const hasWrittenExpectedCounts = options.mode === 'update-expected-counts' && verdict !== null;
  if (hasWrittenExpectedCounts) writeLiturgyExpectedCounts(environment.expectedCountsPath, verdict.measured);
  const impactPath = writeImpact(options, comparison);
  const context: LiturgyRunContext = {
    generatedAt: formatBuiltAt(new Date()),
    mode: options.mode,
    divinumOfficiumCommit: environment.pinnedCommit,
    databaseLabel: describeRepositoryPath(options.base),
    database: prepared.database,
    oracleLabel: describeRepositoryPath(options.oracle),
    platform: prepared.platform,
    referencePlatform: prepared.expected.oracleFingerprints.platform,
    excludedDates: prepared.excludedDates,
    vigiliaSide: environment.side.description,
    activeFamilies: listActiveFamilies(prepared.expected),
    durationSeconds: Math.round((Date.now() - startedAt) / 100) / 10,
    impactFile: impactPath === null ? null : describeRepositoryPath(impactPath),
  };
  writeLiturgyReports(options.output, context, comparison, verdict);
  return { context, comparison, verdict, impactPath, hasWrittenExpectedCounts };
}
