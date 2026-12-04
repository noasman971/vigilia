/**
 * Lecture de la base de contenu derrière une interface, pour Node (CLI, site) et Expo (app).
 *
 * Seule l'interface est posée, sans implémentation. Noms alignés sur le schéma version 1 de
 * @vigilia/content-schema (ADR 0007).
 * - Phase 2 : implémentation Node (`node:sqlite`), pour « liturgy-cli mass ».
 * - Phase 3 : implémentation Expo (`expo-sqlite`), base préremplie en lecture seule.
 *
 * Correspondance colonne → propriété : `snake_case` → `camelCase` ; `is_day_dependent` 0/1 →
 * booléen ; `authors` et `languages` (JSON) → tableaux ; `schema_version` et `text_count` → nombres.
 * Une implémentation vérifie d'abord `PRAGMA user_version` : version inconnue, elle s'arrête avec un
 * message clair, sans lire « au mieux ».
 */
import type { ContentDatabaseKind, RightsStatus, TextDomain } from '@vigilia/content-schema';

export type { TextDomain };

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

/** Une fête fixe du calendrier de 1960. */
export type FixedCalendarEntry = {
  /**
   * Jour au format MM-JJ (ex. « 10-07 »). Exception : « 01-00 » n'est pas une date. C'est la
   * convention de Divinum Officium pour une fête sans date fixe (Tabulae/Kalendaria/1939.txt,
   * ligne « 01-00=01-00=Sanctissimi Nominis Iesu=5= »). La valeur est gardée telle quelle. Le jour
   * où placer cette fête est une question de rubriques, ouverte (phase 2).
   */
  monthDay: string;
  /** Place dans la journée : 0 pour la fête principale. */
  position: number;
  /** Fichier du propre (ex. « Sancti/10-07 »). */
  file: string;
  title: string;
  /** Valeur brute de la table des Kalendaria, pas la classe (celle-ci vient de la section [Rank]). */
  rank: string;
  /** Fiche de la source du calendrier. */
  sourceId: string;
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
 * Accès en lecture seule à la base de contenu.
 * Asynchrone, car `expo-sqlite` l'est dans l'app.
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
