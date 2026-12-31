/**
 * Schéma du contenu de Vigilia : statuts de droits, fiches de sources, manifeste des actifs,
 * schéma SQLite de la base, et contrat de données du moteur (`engine-data.ts`, types seulement).
 * Aucune I/O : utilisable dans Node, l'app et le site.
 */
export { PUBLISHABLE_RIGHTS_STATUSES, RIGHTS_STATUSES, isPublishableRightsStatus } from './rights-status.ts';
export type { PublishableRightsStatus, RightsStatus } from './rights-status.ts';

export {
  RESERVED_SOURCE_IDS,
  SOURCE_ID_PATTERN,
  sourceReviewSchema,
  textSourceSchema,
} from './text-source.ts';
export type { SourceReview, TextSource } from './text-source.ts';

export {
  ASSET_MANIFEST_FILE_NAME,
  DECLARED_MEDIA_EXTENSIONS,
  assetManifestSchema,
  declaredAssetSchema,
  isRepositoryRelativePath,
} from './asset-manifest.ts';
export type { AssetManifest, DeclaredAsset } from './asset-manifest.ts';

export {
  CONTENT_DATABASE_KINDS,
  CONTENT_DATABASE_SCHEMA_SQL,
  CONTENT_DATABASE_SCHEMA_VERSION,
  CONTENT_METADATA_NAMES,
  MISSING_REFERENCE_MARKER_PREFIX,
  PREAMBLE_SECTION_NAME,
  PUBLIC_DATABASE_LANGUAGES,
  TEXT_DOMAINS,
} from './database-schema.ts';
export type { ContentDatabaseKind, ContentMetadataName, TextDomain } from './database-schema.ts';

export { LIBRARY_DATABASE_SCHEMA, LIBRARY_DATABASE_SCHEMA_VERSION } from './library-schema.ts';
export type {
  DevotionRun,
  DevotionText,
  MysteryText,
  RosaryPrayerKey,
  RosaryTexts,
} from './library-schema.ts';

export type {
  BookChapterDocument,
  BookChapterEntry,
  BookDocument,
  BookLine,
  BookUnit,
  ChurchFather,
  BookCorrection,
  BookMisprint,
  BookPart,
  BookSummary,
} from './book-documents.ts';
export type {
  BibleLinksDocument,
  BiblePlace,
  BookLinksDocument,
  CatenaLinksDocument,
  CitingPassage,
  CommentedPassage,
  DailyQuotesDocument,
  MassLinkPart,
  MassLinksDocument,
  MassReading,
  QuotedPassage,
  WrittenReference,
} from './link-documents.ts';

export type {
  DioceseBishops,
  DioceseDocumentName,
  DioceseLimits,
  DioceseOutline,
  StoredBishop,
  StoredDiocese,
} from './diocese-documents.ts';

export { CALENDAR_SECTION_PATTERN } from './engine-data.ts';
export type {
  CalendarData,
  FileHeaders,
  FileId,
  FixedCalendarEntry,
  StoredVariant,
  TextLookup,
} from './engine-data.ts';

export { validateAssetManifest, validateTextSource, validateWithSchema } from './validation.ts';
export type { ValidationResult } from './validation.ts';
