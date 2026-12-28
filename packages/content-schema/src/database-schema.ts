/**
 * Schéma SQLite de la base de contenu, version 2 (ADR 0007, section 2 ; ADR 0008, section 4.4).
 * Le même pour content/build/public.sqlite et content/private/prive.sqlite.
 *
 * - `metadata` : d'où vient la base (commits, date) et ce qu'elle contient (empreinte).
 * - `sources` : une ligne par fiche de content/sources retenue, copie de la fiche.
 * - `texts` : une section de Divinum Officium, dans une langue. Clé stable :
 *   (domain, file, section, variant_condition, language). `id` ne vaut que pour une construction.
 * - `calendar_entries` : fêtes fixes du calendrier de 1960, jour au format MM-JJ.
 * - `temporal_substitutions` (version 2) : fichiers du temporal remplacés en 1960
 *   (`Tabulae/Tempora/Generale.txt` de Divinum Officium), un par fichier remplacé.
 * - `text_provenance` : vue qui donne, pour chaque texte, ce que la spécification exige.
 *
 * Pas d'index FTS5 : Node 22 ne l'embarque pas ; l'app construit sa recherche dans sa propre base.
 * Une base de contenu n'est jamais migrée : elle est reconstruite (section 2.7).
 */
import { PUBLISHABLE_RIGHTS_STATUSES } from './rights-status.ts';

/** Version du schéma, écrite dans `PRAGMA user_version` et dans `metadata.schema_version`. */
export const CONTENT_DATABASE_SCHEMA_VERSION = 2;

/** Domaines d'un texte : la messe, puis l'office. Cet ordre est aussi celui de la construction. */
export const TEXT_DOMAINS = ['missa', 'horas'] as const;

/** Domaine d'un texte. */
export type TextDomain = (typeof TEXT_DOMAINS)[number];

/** Genres de base : publiable, ou privée (avec des textes aux droits non clarifiés). */
export const CONTENT_DATABASE_KINDS = ['public', 'private'] as const;

/** Genre d'une base de contenu. */
export type ContentDatabaseKind = (typeof CONTENT_DATABASE_KINDS)[number];

/** Noms de la table `metadata`, dans l'ordre où la construction les écrit. */
export const CONTENT_METADATA_NAMES = [
  'schema_version',
  'database_kind',
  'built_at',
  'vigilia_commit',
  'divinum_officium_repository',
  'divinum_officium_commit',
  'languages',
  'text_count',
  'content_fingerprint',
] as const;

/** Nom d'une ligne de la table `metadata`. */
export type ContentMetadataName = (typeof CONTENT_METADATA_NAMES)[number];

/**
 * Section d'un fichier sans en-tête (psaumes, ordinaire de la messe). C'est le nom de la clé
 * dans `setupstring_parse_file` de Divinum Officium (SetupString.pl).
 */
export const PREAMBLE_SECTION_NAME = '__preamble';

/**
 * Début de la marque laissée dans un texte à la place d'un renvoi introuvable :
 * « ⟦manquant Fichier:Section⟧ ». Valeur gardée de la phase 0 : la changer modifierait des textes.
 */
export const MISSING_REFERENCE_MARKER_PREFIX = '⟦manquant ';

/**
 * Langues admises dans la base publique : le latin seul.
 * Le français y entrera source par source, avec une fiche complète et une relecture (phase 7).
 */
export const PUBLIC_DATABASE_LANGUAGES = ['la'] as const;

function quoteSqlValues(values: readonly string[]): string {
  return values.map((value) => `'${value.replaceAll("'", "''")}'`).join(', ');
}

const ISO_DATE_GLOB = "'[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'";

/** Statuts connus de la base de contenu. Ceux que Nadleycode a ajoutés ne valent que pour la bibliothèque (ADR 0015). */
const CONTENT_RIGHTS_STATUSES = [
  ...PUBLISHABLE_RIGHTS_STATUSES,
  'a_clarifier',
  'autorisation_requise',
] as const;

/** SQL qui crée une base vide au schéma courant (`CONTENT_DATABASE_SCHEMA_VERSION`). */
export const CONTENT_DATABASE_SCHEMA_SQL = `
CREATE TABLE metadata (
  name TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE TABLE sources (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  authors TEXT NOT NULL CHECK (json_valid(authors) AND json_type(authors) = 'array'),
  edition TEXT NOT NULL,
  url TEXT NOT NULL,
  license TEXT NOT NULL,
  rights_status TEXT NOT NULL
    CHECK (rights_status IN (${quoteSqlValues(CONTENT_RIGHTS_STATUSES)})),
  proof TEXT NOT NULL,
  digital_file TEXT NOT NULL,
  note TEXT NOT NULL,
  reviewer TEXT,
  reviewed_on TEXT CHECK (reviewed_on GLOB ${ISO_DATE_GLOB}),
  CHECK ((reviewer IS NULL) = (reviewed_on IS NULL))
);

CREATE TABLE texts (
  id INTEGER PRIMARY KEY,
  domain TEXT NOT NULL CHECK (domain IN (${quoteSqlValues(TEXT_DOMAINS)})),
  file TEXT NOT NULL,
  section TEXT NOT NULL,
  variant_condition TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL CHECK (language GLOB '[a-z][a-z]' OR language GLOB '[a-z][a-z][a-z]'),
  position INTEGER NOT NULL CHECK (position >= 0),
  is_day_dependent INTEGER NOT NULL CHECK (is_day_dependent IN (0, 1)),
  content TEXT NOT NULL CHECK (trim(content) <> ''),
  source_id TEXT NOT NULL REFERENCES sources(id),
  reviewer TEXT,
  reviewed_on TEXT CHECK (reviewed_on GLOB ${ISO_DATE_GLOB}),
  CHECK ((reviewer IS NULL) = (reviewed_on IS NULL)),
  UNIQUE (domain, file, section, variant_condition, language)
);
CREATE INDEX texts_by_source ON texts(source_id, language);

CREATE TABLE calendar_entries (
  month_day TEXT NOT NULL CHECK (month_day GLOB '[0-1][0-9]-[0-3][0-9]'),
  position INTEGER NOT NULL CHECK (position >= 0),
  file TEXT NOT NULL,
  title TEXT NOT NULL,
  rank TEXT NOT NULL,
  source_id TEXT NOT NULL REFERENCES sources(id),
  PRIMARY KEY (month_day, position)
);

CREATE TABLE temporal_substitutions (
  from_file TEXT PRIMARY KEY NOT NULL CHECK (from_file GLOB 'Tempora/?*'),
  to_file TEXT NOT NULL CHECK (to_file GLOB 'Tempora/?*' AND to_file <> from_file),
  source_id TEXT NOT NULL REFERENCES sources(id)
) STRICT;

CREATE VIEW text_provenance AS
SELECT t.id AS text_id, t.domain, t.file, t.section, t.variant_condition, t.language,
       s.id AS source_id, s.name AS source_name, s.authors, s.edition, s.url, s.license,
       s.rights_status, s.proof, s.digital_file,
       t.reviewer AS text_reviewer, t.reviewed_on AS text_reviewed_on,
       s.reviewer AS source_reviewer, s.reviewed_on AS source_reviewed_on
FROM texts AS t JOIN sources AS s ON s.id = t.source_id;

PRAGMA user_version = ${CONTENT_DATABASE_SCHEMA_VERSION};
`;
