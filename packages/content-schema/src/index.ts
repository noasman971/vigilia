/**
 * Schéma du contenu de Vigilia : statuts de droits, fiches de sources, manifeste des actifs
 * et schéma SQLite de la base. Aucune I/O : utilisable dans Node, l'app et le site.
 */
export { PUBLISHABLE_RIGHTS_STATUSES, RIGHTS_STATUSES, isPublishableRightsStatus } from './rights-status.ts';
export type { PublishableRightsStatus, RightsStatus } from './rights-status.ts';

export { sourceReviewSchema, textSourceSchema } from './text-source.ts';
export type { SourceReview, TextSource } from './text-source.ts';

export {
  ASSET_MANIFEST_FILE_NAME,
  DECLARED_MEDIA_EXTENSIONS,
  assetManifestSchema,
  declaredAssetSchema,
  isRepositoryRelativePath,
} from './asset-manifest.ts';
export type { AssetManifest, DeclaredAsset } from './asset-manifest.ts';

export { CONTENT_DATABASE_SCHEMA_SQL, PUBLIC_DATABASE_LANGUAGES } from './database-schema.ts';

export { validateAssetManifest, validateTextSource, validateWithSchema } from './validation.ts';
export type { ValidationResult } from './validation.ts';
