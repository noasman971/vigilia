/**
 * Lecture de la base de contenu, pour Node (CLI, site) et Expo (app).
 *
 * Deux accès :
 * - synchrone, pour le moteur (phase 2, ADR 0008, sections 4.2 et 4.3) : `readCalendarData` (instantané
 *   du calendrier), `openCalendarData` (le même pour l'app, en-têtes lus à la demande) et `createTextLookup`
 *   (textes de la composition), sur un `SqlRows` minimal ; en mémoire pour les tests
 *   (`createMemoryCalendarData`, `createMemoryTextLookup`). Sans Node : l'adaptateur `node:sqlite` est dans
 *   le sous-chemin `@vigilia/content-reader/node`, celui d'`expo-sqlite` dans l'app
 *   (`apps/mobile/src/content/open-content.ts`) ;
 * - asynchrone, pour l'interface de l'app : l'interface `ContentReader`, encore sans implémentation.
 *
 * Correspondance colonne → propriété : `snake_case` → `camelCase` ; `is_day_dependent` 0/1 →
 * booléen ; `authors` et `languages` (JSON) → tableaux ; `schema_version` et `text_count` → nombres.
 * Une implémentation vérifie d'abord `PRAGMA user_version` : version inconnue, elle s'arrête avec un
 * message clair, sans lire « au mieux ».
 */
import type {
  ContentDatabaseKind,
  FixedCalendarEntry,
  RightsStatus,
  TextDomain,
} from '@vigilia/content-schema';

export type { FixedCalendarEntry, TextDomain };
export type { CalendarData, FileHeaders, FileId, StoredVariant, TextLookup } from '@vigilia/content-schema';

export {
  CALENDAR_LANGUAGE,
  COMMENT_FILE,
  makeHeadersKey,
  readCalendarData,
  readSchemaVersion,
} from './calendar-data.ts';
export { checkContentSchema } from './schema-check.ts';
export { CONTENT_DATABASE_ERROR_CODES, ContentDatabaseError } from './errors.ts';
export type { ContentDatabaseErrorCode } from './errors.ts';
export { openCalendarData } from './headers-on-demand.ts';
export { createMemoryCalendarData, createMemoryTextLookup, MEMORY_CONTENT_FINGERPRINT } from './memory.ts';
export type { MemoryCalendarInput, MemoryText } from './memory.ts';
export type { SqlParameter, SqlRow, SqlRows } from './sql-rows.ts';
export { createTextLookup } from './text-lookup.ts';

/** Code de langue d'un texte : « la », « fr »… */
export type LanguageCode = string;

/** Désigne une section d'un fichier de Divinum Officium, dans une langue, toutes variantes confondues. */
export type TextKey = {
  domain: TextDomain;
  /** Fichier relatif au dossier de la langue, sans extension (ex. « Sancti/10-07 »). */
  file: string;
  /** Section du fichier (ex. « Introitus » ; « __preamble » pour un fichier sans en-tête). */
  section: string;
  language: LanguageCode;
};

/**
 * Clé stable d'un texte : (domain, file, section, variantCondition, language).
 * Les données de l'utilisateur (notes, signets) l'utilisent, jamais `texts.id`.
 */
export type TextVariantKey = TextKey & {
  /** Condition de Divinum Officium qui choisit cette variante ; vide pour la variante sans condition. */
  variantCondition: string;
};

/** Un texte lu dans la base, avec sa source et sa relecture. */
export type StoredText = TextVariantKey & {
  /** Rang de la section dans son fichier : parmi les variantes vraies, la plus grande l'emporte. */
  position: number;
  /** Vrai si le contenu garde des conditions à évaluer selon le jour. */
  isDayDependent: boolean;
  /** Texte, lignes séparées par « \n ». */
  content: string;
  /** Identifiant de la fiche de source (content/sources/<id>.json). */
  sourceId: string;
  /** Relecture humaine de **ce** texte ; `null` : brouillon, ou texte de référence non relu. */
  reviewer: string | null;
  /** Date de cette relecture (AAAA-MM-JJ), ou `null`. */
  reviewedOn: string | null;
};

/** Table `metadata` : d'où vient la base et ce qu'elle contient. */
export type ContentDatabaseMetadata = {
  schemaVersion: number;
  databaseKind: ContentDatabaseKind;
  /** Date de construction, UTC : AAAA-MM-JJTHH:MM:SSZ. */
  builtAt: string;
  /** Commit du dépôt Vigilia, suivi de « +modified » si l'arbre était modifié, ou « unknown ». */
  vigiliaCommit: string;
  divinumOfficiumRepository: string;
  divinumOfficiumCommit: string;
  languages: LanguageCode[];
  textCount: number;
  /** « sha256: » suivi de 64 caractères hexadécimaux. */
  contentFingerprint: string;
};

/**
 * Provenance d'un texte (vue `text_provenance`) : ce que la spécification exige pour chaque texte.
 * La relecture du texte et celle de la fiche restent séparées.
 */
export type TextProvenance = TextVariantKey & {
  /** Numéro interne, valable pour une construction seulement : jamais stocké hors de la base. */
  textId: number;
  sourceId: string;
  sourceName: string;
  authors: string[];
  edition: string;
  url: string;
  license: string;
  rightsStatus: RightsStatus;
  proof: string;
  digitalFile: string;
  textReviewer: string | null;
  textReviewedOn: string | null;
  sourceReviewer: string | null;
  sourceReviewedOn: string | null;
};

/**
 * Accès en lecture seule à la base de contenu, pour l'interface de l'app.
 * Asynchrone, car `expo-sqlite` l'est dans l'app. Le moteur, lui, lit par `readCalendarData` et
 * `createTextLookup`, synchrones.
 */
export interface ContentReader {
  /** Métadonnées de la base. */
  readMetadata(): Promise<ContentDatabaseMetadata>;

  /**
   * Variantes d'un texte, dans l'ordre de `position` croissante.
   * @returns Un tableau vide si le texte est absent : l'app affiche alors « absent », sans le remplacer.
   */
  findTexts(key: TextKey): Promise<StoredText[]>;

  /**
   * Provenance d'une variante d'un texte.
   * @returns `null` si le texte est absent.
   */
  readTextProvenance(key: TextVariantKey): Promise<TextProvenance | null>;

  /**
   * Fêtes fixes d'un jour, la principale d'abord.
   * @param monthDay Valeur de `month_day` : jour au format MM-JJ, ou « 01-00 » (voir
   *   `FixedCalendarEntry.monthDay`).
   */
  listFixedCalendarEntries(monthDay: string): Promise<FixedCalendarEntry[]>;
}
