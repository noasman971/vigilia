/**
 * Construction du contenu de Vigilia (Node seulement).
 *
 * Les scripts sont dans package.json : « sources », « construire », « verifier-droits ».
 * Ce point d'entrée expose leurs briques, pour les outils de comparaison (tools/reference).
 */
export {
  describeCacheProblem,
  divinumOfficiumConfigSchema,
  ensureDivinumOfficiumCache,
  inspectDivinumOfficiumCache,
  readDivinumOfficiumConfig,
  selectSparseCheckoutPaths,
} from './divinum-officium.ts';
export type {
  CacheOutcome,
  DivinumOfficiumCacheState,
  DivinumOfficiumConfig,
  DivinumOfficiumScope,
  EnsureCacheOptions,
} from './divinum-officium.ts';
export {
  DEFAULT_CONTENT_PATHS,
  DIVINUM_OFFICIUM_CONFIG_PATH,
  REPOSITORY_ROOT,
  resolveContentPaths,
} from './paths.ts';
export type { ContentPaths } from './paths.ts';
export { checkDependencyLicenses, isAcceptedLicenseExpression } from './dependency-licenses.ts';
export type { DependencyLicenseReport } from './dependency-licenses.ts';
export { verifyRights } from './rights-verification.ts';
export type { RightsVerificationReport } from './rights-verification.ts';
export { loadTextSources, readTextSourceFiles } from './text-sources.ts';
export type { TextSourceFilesReading } from './text-sources.ts';
export { Corpus, analyser } from './textes.ts';
export type { Section } from './textes.ts';
