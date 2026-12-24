/**
 * Construction du contenu de Vigilia (Node seulement).
 *
 * Les scripts sont dans package.json : « contenu », « contenu:sources », « contenu:construire »,
 * « verifier-droits ». Ce point d'entrée expose leurs briques, et celles des outils de comparaison
 * (tools/reference : « contenu:comparer », « contenu:non-regression »).
 */
export {
  KALENDARIUM_EDITIONS,
  buildContentDatabase,
  buildRepositoryContent,
  describeReportPath,
  describeVigiliaCommit,
  formatBuiltAt,
  listCorpusFiles,
} from './content-database-builder.ts';
export type {
  ContentBuildOptions,
  ContentBuildReport,
  CorpusBuildReport,
  FlaggedCalendarTitle,
  FlaggedText,
} from './content-database-builder.ts';
export {
  EXCLUSION_KINDS,
  ExclusionCounter,
  describeIneffectiveExclusions,
  listExclusionElements,
  matchExclusionRule,
} from './content-exclusions.ts';
export type {
  ContentExclusions,
  ExclusionElement,
  ExclusionKind,
  ExclusionMatch,
  SectionKey,
} from './content-exclusions.ts';
export { CONTENT_FINGERPRINT_TABLES, computeContentFingerprint } from './content-fingerprint.ts';
export {
  compareContentDatabases,
  detectContentDatabaseSchema,
  readComparableDatabase,
} from './content-database-comparison.ts';
export type {
  ComparableDatabase,
  ComparableTemporalSubstitution,
  ComparableText,
  ContentDatabaseComparison,
  ContentDatabaseSchema,
} from './content-database-comparison.ts';
export {
  describeCacheProblem,
  divinumOfficiumConfigSchema,
  ensureDivinumOfficiumCache,
  inspectDivinumOfficiumCache,
  isContentPath,
  listLanguageIndependentFolders,
  readDivinumOfficiumConfig,
  selectSparseCheckoutPaths,
} from './divinum-officium.ts';
export type {
  CacheOutcome,
  DivinumOfficiumCacheState,
  DivinumOfficiumConfig,
  DivinumOfficiumCorpusConfig,
  DivinumOfficiumScope,
  EnsureCacheOptions,
  LanguageIndependentFolder,
} from './divinum-officium.ts';
export { DivinumOfficiumCorpus, parseSections } from './divinum-officium-corpus.ts';
export type { CorpusSection, ResolvedSection } from './divinum-officium-corpus.ts';
export {
  ENGLISH_MARKER_WORDS,
  FRENCH_MARKER_WORDS,
  LANGUAGE_CHECK_ABSOLUTE_MARKER_COUNT,
  LANGUAGE_CHECK_MIN_MARKER_COUNT,
  LANGUAGE_CHECK_MIN_MARKER_RATIO,
  checkTextLanguage,
} from './language-check.ts';
export type { LanguageCheckResult, SuspectedLanguage } from './language-check.ts';
export { readLanguageCheckExceptions } from './language-check-exceptions.ts';
export type {
  CalendarTitleException,
  LanguageCheckException,
  LanguageCheckExceptionsReading,
} from './language-check-exceptions.ts';
export {
  DEFAULT_CONTENT_PATHS,
  DIVINUM_OFFICIUM_CONFIG_PATH,
  REPOSITORY_ROOT,
  describeRepositoryPath,
  resolveContentPaths,
} from './paths.ts';
export { describeError } from './errors.ts';
export type { ContentPaths } from './paths.ts';
export { checkDependencyLicenses, isAcceptedLicenseExpression } from './dependency-licenses.ts';
export type { DependencyLicenseReport } from './dependency-licenses.ts';
export { verifyRights } from './rights-verification.ts';
export type { RightsVerificationReport } from './rights-verification.ts';
export {
  TEMPORAL_SUBSTITUTIONS_FILE,
  TEMPORAL_SUBSTITUTIONS_VERSION,
  insertTemporalSubstitutions,
  readTemporalSubstitutions,
  selectTemporalSubstitutions,
} from './temporal-substitutions.ts';
export type {
  ExcludedTemporalSubstitution,
  TemporalSubstitutionLine,
  TemporalSubstitutionsReport,
} from './temporal-substitutions.ts';
export { loadTextSources, readTextSourceFiles } from './text-sources.ts';
export type { TextSourceFilesReading } from './text-sources.ts';
