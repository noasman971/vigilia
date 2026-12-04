/**
 * Comparaison avec le moteur Perl de Divinum Officium, et non-régression (Node seulement).
 *
 * Les scripts sont dans package.json : « contenu:comparer » (src/compare-with-divinum-officium.ts) et
 * « contenu:non-regression » (src/check-non-regression.ts). Ce point d'entrée expose leurs briques.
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
