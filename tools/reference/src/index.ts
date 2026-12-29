/**
 * Comparaison avec le moteur Perl de Divinum Officium, et non-régression (Node seulement).
 *
 * Les scripts sont dans package.json : « contenu:comparer » (src/compare-with-divinum-officium.ts),
 * « contenu:non-regression » (src/check-non-regression.ts) et « liturgie:oracle »
 * (src/run-liturgy-oracle.ts ; heures de l'office : src/run-hours-oracle.ts). Ce point d'entrée expose leurs
 * briques.
 */
export {
  CLASSIFIED_STATUSES,
  DIFFERENCE_CATEGORIES,
  applyClassifications,
  classificationsFileSchema,
  computeDifferenceFingerprints,
  parseClassifications,
  readClassifications,
} from './classifications.ts';
export type {
  Classification,
  ClassificationOutcome,
  ClassifiedDifference,
  ClassifiedStatus,
  DifferenceCategory,
  DifferenceFingerprints,
  StaleClassification,
  StaleReason,
} from './classifications.ts';
export {
  EXPECTED_COUNTS_UPDATE_HINT,
  UPDATE_EXPECTED_COUNTS_COMMAND,
  compareExpectedCounts,
  describeExpectedCountMismatch,
  expectedCountsFileSchema,
  measureExpectedCounts,
  parseExpectedCounts,
  readExpectedCounts,
  writeExpectedCounts,
} from './expected-counts.ts';
export type { ExpectedCountMismatch, ExpectedCounts, ExpectedScopeCounts } from './expected-counts.ts';
export {
  COMPARED_LANGUAGE,
  COMPARED_STATUSES,
  FIDELITY_SCOPES,
  FIDELITY_STATUSES,
  compareWithReference,
  countFidelityEntries,
  createEmptyStatusCounts,
  isComparedStatus,
  isConditionalIdentical,
  isReportedMissingText,
  isUnresolvedReferenceText,
  listUncomparedMissingMarkerVariants,
  selectFidelityScope,
} from './fidelity-comparison.ts';
export type {
  FidelityComparisonInput,
  FidelityCounts,
  FidelityEntry,
  FidelityScope,
  FidelityStatus,
  StatusCounts,
  VigiliaVariant,
} from './fidelity-comparison.ts';
export {
  CATEGORY_LABELS,
  STATUS_LABELS,
  buildFidelityDifferences,
  buildFidelitySummary,
  formatCount,
  renderFidelityMarkdown,
} from './fidelity-report.ts';
export type {
  CategoryCounts,
  DetailedDifference,
  FidelityDifferences,
  FidelityRunContext,
  FidelitySummary,
  ScopeSummary,
  SectionKeyRecord,
  UncomparedMissingMarkerText,
} from './fidelity-report.ts';
export { computeNormalizedTextSha256, locateFirstDifference, normalizeWhitespace } from './normalization.ts';
export type { DifferenceLocation } from './normalization.ts';
export {
  CLASSIFICATIONS_PATH,
  DEFAULT_FIDELITY_OUTPUT_DIRECTORY,
  DEFAULT_NON_REGRESSION_OUTPUT_DIRECTORY,
  DUMP_SECTIONS_SCRIPT_PATH,
  EXPECTED_COUNTS_PATH,
  PHASE_0_PUBLIC_DATABASE_PATH,
  REFERENCE_CACHE_DIRECTORY,
  describeRepositoryPath,
  resolveRepositoryPath,
} from './paths.ts';
export { PERL_NOT_FOUND_MESSAGE, locatePerl, runDumpSections } from './perl-runtime.ts';
export type {
  CommandResult,
  CommandRunner,
  DumpSectionsOptions,
  DumpSectionsRun,
  PerlLocation,
  PerlLookupEnvironment,
} from './perl-runtime.ts';
export { checkPreamblesAgainstRawFiles, readLikeDoRead } from './raw-preamble-check.ts';
export type { RawPreambleResult } from './raw-preamble-check.ts';
export {
  EXPECTED_PERL_PROBLEM_COUNTS,
  UNIT_SEPARATOR,
  describeSectionKey,
  listFolderArguments,
  listReferenceDumpProblems,
  parsePerlDiagnostics,
  parseReferenceDump,
  parseReferenceLine,
  readDumpSectionsRun,
} from './reference-dump.ts';
export type { PerlDiagnostics, ReferenceSection } from './reference-dump.ts';
export { computeFileSha256, readVigiliaDatabase, readVigiliaDatabaseFile } from './vigilia-database.ts';
export type { VigiliaDatabase } from './vigilia-database.ts';
export {
  ORACLE_HOURS_SCHEMA_VERSION,
  ORACLE_HOUR_NAMES,
  createHoursLineReader,
  oracleHourLineSchema,
  oracleHoursDefinitionSchema,
} from './liturgy/hours-line.ts';
export type {
  HoursLineReader,
  OracleHour,
  OracleHourContent,
  OracleHourName,
  OracleHourState,
} from './liturgy/hours-line.ts';
export { hoursManifestSchema, readHoursManifest } from './liturgy/hours-manifest.ts';
export type { HoursCacheKey, HoursManifest, HoursManifestOutput } from './liturgy/hours-manifest.ts';
export { HOURS_VOTIVES, LITTLE_OFFICE_YEARS, findHoursPass } from './liturgy/hours-pass.ts';
export type { HoursPass, HoursVotive } from './liturgy/hours-pass.ts';
export {
  DEFAULT_HOURS_OUTPUT_DIRECTORY,
  DEFAULT_LITTLE_OFFICE_OUTPUT_DIRECTORY,
  HOURS_MANIFEST_FILE_NAME,
  HOURS_ORACLE_SCRIPT_PATH,
  LITTLE_OFFICE_ORACLE_SCRIPT_PATH,
  describeHoursFileName,
} from './liturgy/hours-paths.ts';
export {
  LINE_FINGERPRINTS_SCHEMA_VERSION,
  buildLineFingerprints,
  compareLineFingerprints,
  computeFileSha256Label,
  computeSha256Label,
  computeUnitFingerprints,
  lineFingerprintsFileSchema,
  readLineFingerprints,
  writeLineFingerprints,
} from './liturgy/oracle-fingerprints.ts';
export type {
  FingerprintedOutput,
  LineFingerprintsComparison,
  LineFingerprintsFile,
  OutputFingerprints,
} from './liturgy/oracle-fingerprints.ts';
export {
  DEFAULT_ORACLE_YEARS,
  ORACLE_EXIT_CODES,
  ORACLE_USAGE,
  chooseOracleExitCode,
  judgeLineFingerprints,
  listOracleYears,
  readOracleCommandOptions,
} from './liturgy/oracle-command.ts';
export type { FingerprintsVerdict, OracleCommandOptions } from './liturgy/oracle-command.ts';
export {
  ORACLE_DISMISSALS,
  ORACLE_LINE_SCHEMA_VERSION,
  ORACLE_ORDINARY_SCHEMA_VERSION,
  ORACLE_ORDO_BRANCHES,
  ORACLE_OUTPUT_KINDS,
  ORACLE_PROPER_SECTIONS,
  TRANSFER_TABLES_SCHEMA_VERSION,
  describeOracleUnit,
  massDayLineSchema,
  officeDayLineSchema,
  ordinaryDefinitionLineSchema,
  ordinaryMassLineSchema,
  ordinaryPrayersLineSchema,
  parseOracleLine,
  parseTransferTables,
  properLineSchema,
  transferTablesFileSchema,
} from './liturgy/oracle-line.ts';
export type {
  MassDayLine,
  OfficeDayLine,
  OracleLine,
  OracleOutputKind,
  OrdinaryMassLine,
  OrdinaryOutputLine,
  ProperLine,
  TransferTablesFile,
} from './liturgy/oracle-line.ts';
export {
  ORACLE_MANIFEST_OUTPUT_KINDS,
  ORACLE_MANIFEST_SCHEMA_VERSION,
  buildOracleManifest,
  computeOracleCacheKey,
  findReusableOutput,
  isSameOracleCacheKey,
  oracleManifestSchema,
  readOracleManifest,
  readSparseCheckoutPatterns,
  writeOracleManifest,
} from './liturgy/oracle-manifest.ts';
export type {
  OracleCacheKey,
  OracleManifest,
  OracleManifestOutput,
  OracleManifestOutputKind,
} from './liturgy/oracle-manifest.ts';
export {
  DEFAULT_ORACLE_OUTPUT_DIRECTORY,
  LITURGY_ORACLE_SCRIPT_PATH,
  ORACLE_LINE_FINGERPRINTS_FILE_NAME,
  ORACLE_MANIFEST_FILE_NAME,
  TEMPORAL_SUBSTITUTIONS_CODE_PATH,
  TEMPORAL_SUBSTITUTIONS_FILE_NAME,
  TRANSFER_TABLES_FILE_NAME,
  TRANSFER_TABLES_SCRIPT_PATH,
  describeOracleOutputFileName,
} from './liturgy/oracle-paths.ts';
export { computeShortFingerprint, createOrdinaryLineReader } from './liturgy/ordinary-output.ts';
export type { CallTexts, OrdinaryLineReader, OrdinaryMassTexts } from './liturgy/ordinary-output.ts';
export {
  EXPECTED_TRANSFER_TABLE_COUNT,
  ORDINARY_ZERO_DIAGNOSTICS,
  TRANSFER_TABLES_ZERO_DIAGNOSTICS,
  ZERO_DIAGNOSTICS,
  buildOracleJobArguments,
  buildPerlEnvironment,
  createLineSplitter,
  describeOracleJobFileName,
  describeOraclePlatform,
  listOracleJobs,
  listOutputProblems,
  parseOracleDiagnostics,
  prepareOutputDirectory,
  readPerlVersion,
  runOracleJob,
  runOracleJobs,
  runPerlToFile,
  selectManifestDiagnostics,
  writeTemporalSubstitutions,
} from './liturgy/run-oracle.ts';
export type {
  OracleDiagnostics,
  OracleExtraOutputs,
  OracleJob,
  OracleJobOutcome,
  OracleJobsResult,
  OracleRunContext,
  OracleScripts,
  PerlFileRun,
  PerlFileRunOptions,
} from './liturgy/run-oracle.ts';
export {
  TEMPORAL_SUBSTITUTIONS_SOURCE_PATH,
  TEMPORAL_SUBSTITUTIONS_VERSION,
  readTemporalSubstitutions1960,
  selectTemporalSubstitutions1960,
} from './liturgy/temporal-substitutions-1960.ts';
export type {
  TemporalSubstitution,
  TemporalSubstitutionsFile,
} from './liturgy/temporal-substitutions-1960.ts';
