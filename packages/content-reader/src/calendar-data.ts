/**
 * Instantané du calendrier (`CalendarData`, ADR 0008, section 4.2), lu en une fois dans la base.
 *
 * Ce qui entre : la version du schéma, l'empreinte du contenu, `calendar_entries`, les remplacements
 * du temporal (`temporal_substitutions`, exigée dès le schéma 2 ; carte vide pour une base au
 * schéma 1, que seul un appelant qui l'admet ouvre), les noms des sections
 * de chaque fichier latin des deux domaines, le texte des sections de `CALENDAR_SECTION_PATTERN`, et
 * toutes les sections de horas/Psalterium/Comment. Latin seulement : le calendrier ne lit pas les
 * traductions.
 */
// Sous-chemins : l'index de content-schema charge zod, inutile au lecteur et lourd dans l'app.
import { TEXT_DOMAINS, type TextDomain } from '@vigilia/content-schema/database-schema';
import {
  CALENDAR_SECTION_PATTERN,
  type CalendarData,
  type FileHeaders,
  type FileId,
  type FixedCalendarEntry,
  type StoredVariant,
} from '@vigilia/content-schema/engine-data';
import { ContentDatabaseError } from './errors.ts';
import { readFlagColumn, readIntegerColumn, readTextColumn, type SqlRow, type SqlRows } from './sql-rows.ts';

/** Langue des textes que lit le calendrier. */
export const CALENDAR_LANGUAGE = 'la';

/** Premier schéma qui a la table `temporal_substitutions` (ADR 0008, section 4.4). */
export const TEMPORAL_SUBSTITUTIONS_SCHEMA_VERSION = 2;

/** Fichier des libellés (classes, semaines, mois), dans le domaine `horas`. */
export const COMMENT_FILE: FileId = 'Psalterium/Comment';

/** Un fichier, dans un domaine. */
export interface DomainFile {
  readonly domain: TextDomain;
  readonly file: FileId;
}

/** Noms de sections latines d'un fichier : ordre quelconque, doublons admis. */
export interface FileSectionList extends DomainFile {
  readonly sections: readonly string[];
}

/** Une variante d'une section d'un fichier, dans un domaine. */
export interface SectionVariant extends DomainFile {
  readonly section: string;
  readonly variant: StoredVariant;
}

/** Ce qu'il faut pour assembler un instantané. */
export interface CalendarDataParts {
  readonly schemaVersion: number;
  readonly contentFingerprint: string;
  readonly fixedEntries: readonly FixedCalendarEntry[];
  readonly temporalSubstitutions: readonly (readonly [FileId, FileId])[];
  /** Noms des sections latines ; plusieurs listes d'un même fichier sont réunies. */
  readonly sectionLists: readonly FileSectionList[];
  /**
   * Sections d'en-tête, dans l'ordre de la base : les variantes gardent cet ordre. Celles qui ne
   * suivent pas `CALENDAR_SECTION_PATTERN` sont ignorées.
   */
  readonly headerTexts: readonly SectionVariant[];
  /** Sections de horas/Psalterium/Comment, dans l'ordre de la base. */
  readonly commentTexts: readonly SectionVariant[];
}

/** Ce dont se tirent les en-têtes des fichiers. */
export type HeaderParts = Pick<CalendarDataParts, 'sectionLists' | 'headerTexts'>;

/** Clé de `CalendarData.headers` : `${domain}:${file}`. */
export function makeHeadersKey(domain: TextDomain, file: FileId): string {
  return `${domain}:${file}`;
}

/** En-têtes d'un fichier en construction. */
interface FileHeadersDraft extends DomainFile {
  readonly sections: Map<string, StoredVariant[]>;
  readonly names: Set<string>;
}

function draftHeaders(drafts: Map<string, FileHeadersDraft>, item: DomainFile): FileHeadersDraft {
  const key = makeHeadersKey(item.domain, item.file);
  let draft = drafts.get(key);
  if (draft === undefined) {
    draft = { domain: item.domain, file: item.file, sections: new Map(), names: new Set() };
    drafts.set(key, draft);
  }
  return draft;
}

function appendVariant(sections: Map<string, StoredVariant[]>, item: SectionVariant): void {
  const variants = sections.get(item.section);
  if (variants === undefined) sections.set(item.section, [item.variant]);
  else variants.push(item.variant);
}

function finishHeaders(draft: FileHeadersDraft): FileHeaders {
  const sectionNames = [...draft.names].sort();
  return { domain: draft.domain, file: draft.file, sections: draft.sections, sectionNames };
}

/** En-têtes de chaque fichier nommé dans ces listes. */
export function assembleHeaders(parts: HeaderParts): ReadonlyMap<string, FileHeaders> {
  const drafts = new Map<string, FileHeadersDraft>();
  for (const list of parts.sectionLists) {
    const draft = draftHeaders(drafts, list);
    for (const section of list.sections) draft.names.add(section);
  }
  for (const item of parts.headerTexts) {
    if (!CALENDAR_SECTION_PATTERN.test(item.section)) continue;
    const draft = draftHeaders(drafts, item);
    draft.names.add(item.section);
    appendVariant(draft.sections, item);
  }
  return new Map([...drafts].map(([key, draft]) => [key, finishHeaders(draft)]));
}

function groupFixedEntries(
  entries: readonly FixedCalendarEntry[],
): ReadonlyMap<string, readonly FixedCalendarEntry[]> {
  const byDay = new Map<string, FixedCalendarEntry[]>();
  for (const entry of entries) {
    const day = byDay.get(entry.monthDay);
    if (day === undefined) byDay.set(entry.monthDay, [entry]);
    else day.push(entry);
  }
  for (const day of byDay.values()) day.sort((left, right) => left.position - right.position);
  return byDay;
}

/**
 * Assemble un instantané à partir de listes déjà lues (base ou mémoire). Fonction pure.
 * @param parts Listes lues ; les variantes gardent l'ordre de la base.
 */
export function assembleCalendarData(parts: CalendarDataParts): CalendarData {
  const commentSections = new Map<string, StoredVariant[]>();
  for (const item of parts.commentTexts) appendVariant(commentSections, item);
  return {
    schemaVersion: parts.schemaVersion,
    contentFingerprint: parts.contentFingerprint,
    fixedEntries: groupFixedEntries(parts.fixedEntries),
    temporalSubstitutions: new Map(parts.temporalSubstitutions),
    headers: assembleHeaders(parts),
    commentSections,
  };
}

/** Séparateur des noms de sections réunis par `group_concat` : aucun nom n'a de saut de ligne. */
const SECTION_SEPARATOR = '\n';

const FINGERPRINT_SQL = "SELECT value FROM metadata WHERE name = 'content_fingerprint'";
const FIXED_ENTRIES_SQL =
  'SELECT month_day, position, file, title, rank, source_id FROM calendar_entries ORDER BY month_day, position';
const SUBSTITUTIONS_TABLE_SQL =
  "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'temporal_substitutions'";
const SUBSTITUTIONS_SQL = 'SELECT from_file, to_file FROM temporal_substitutions ORDER BY from_file';
/**
 * Une ligne par fichier (3 215 au lieu de 36 661 : cinq fois plus rapide, mesuré le 10 décembre 2026).
 * L'ordre de `group_concat` n'est pas garanti : les noms sont triés à l'assemblage.
 */
const SECTION_LISTS_SQL = `SELECT domain, file, group_concat(section, char(10)) AS sections
  FROM texts WHERE language = ? GROUP BY domain, file`;
const VARIANT_COLUMNS = 'domain, file, section, variant_condition, content, is_day_dependent';
/**
 * Sur-ensemble de `CALENDAR_SECTION_PATTERN` en SQL (SQLite n'a pas d'expression régulière). Le motif
 * est appliqué ensuite (`assembleHeaders`). Le test avec base vérifie que rien ne manque.
 */
export const IS_HEADER_SECTION_SQL =
  "(section IN ('Rank', 'Rule', 'Officium', 'Name') OR section GLOB 'Commemoratio*')";
const HEADER_TEXTS_SQL = `SELECT ${VARIANT_COLUMNS} FROM texts WHERE language = ?
  AND ${IS_HEADER_SECTION_SQL} ORDER BY domain, file, position`;
const COMMENT_SQL = `SELECT ${VARIANT_COLUMNS} FROM texts
  WHERE language = ? AND domain = 'horas' AND file = ? ORDER BY position`;

/** Lit `PRAGMA user_version`. @throws {ContentDatabaseError} `corrupt` si la valeur manque. */
export function readSchemaVersion(rows: SqlRows): number {
  const [row] = rows.all('PRAGMA user_version');
  if (row === undefined) throw new ContentDatabaseError('corrupt', 'PRAGMA user_version illisible.');
  return readIntegerColumn(row, 'user_version');
}

function readContentFingerprint(rows: SqlRows): string {
  const [row] = rows.all(FINGERPRINT_SQL);
  if (row === undefined) {
    throw new ContentDatabaseError(
      'corrupt',
      'Base de contenu sans empreinte (metadata.content_fingerprint).',
    );
  }
  return readTextColumn(row, 'value');
}

function toFixedEntry(row: SqlRow): FixedCalendarEntry {
  return {
    monthDay: readTextColumn(row, 'month_day'),
    position: readIntegerColumn(row, 'position'),
    file: readTextColumn(row, 'file'),
    title: readTextColumn(row, 'title'),
    rank: readTextColumn(row, 'rank'),
    sourceId: readTextColumn(row, 'source_id'),
  };
}

/**
 * Remplacements du temporal. Sans la table : aucun au schéma 1 ; base abîmée dès le schéma 2, car une
 * carte vide ferait prendre au moteur le fichier de base sans bruit (`Tempora/Quad6-0` au lieu de
 * `Tempora/Quad6-0r`…).
 */
function readTemporalSubstitutions(rows: SqlRows, schemaVersion: number): (readonly [FileId, FileId])[] {
  if (rows.all(SUBSTITUTIONS_TABLE_SQL).length === 0) {
    if (schemaVersion < TEMPORAL_SUBSTITUTIONS_SCHEMA_VERSION) return [];
    throw new ContentDatabaseError(
      'corrupt',
      `Base de contenu au schéma ${schemaVersion} sans table temporal_substitutions.`,
    );
  }
  return rows
    .all(SUBSTITUTIONS_SQL)
    .map((row) => [readTextColumn(row, 'from_file'), readTextColumn(row, 'to_file')]);
}

function toDomainFile(row: SqlRow): DomainFile {
  const domain = readTextColumn(row, 'domain');
  const known = TEXT_DOMAINS.find((candidate) => candidate === domain);
  if (known === undefined)
    throw new ContentDatabaseError('corrupt', `Domaine de texte inconnu : « ${domain} ».`);
  return { domain: known, file: readTextColumn(row, 'file') };
}

function toSectionList(row: SqlRow): FileSectionList {
  return { ...toDomainFile(row), sections: readTextColumn(row, 'sections').split(SECTION_SEPARATOR) };
}

/** Lit une variante d'une ligne de `texts` (colonnes `variant_condition`, `content`, `is_day_dependent`). */
export function toStoredVariant(row: SqlRow): StoredVariant {
  return {
    variantCondition: readTextColumn(row, 'variant_condition'),
    text: readTextColumn(row, 'content'),
    isDayDependent: readFlagColumn(row, 'is_day_dependent'),
  };
}

function toSectionVariant(row: SqlRow): SectionVariant {
  return { ...toDomainFile(row), section: readTextColumn(row, 'section'), variant: toStoredVariant(row) };
}

/** Lit, en deux requêtes, de quoi assembler les en-têtes de tous les fichiers : elles parcourent la base entière. */
export function readHeaderParts(rows: SqlRows): HeaderParts {
  return {
    sectionLists: rows.all(SECTION_LISTS_SQL, CALENDAR_LANGUAGE).map(toSectionList),
    headerTexts: rows.all(HEADER_TEXTS_SQL, CALENDAR_LANGUAGE).map(toSectionVariant),
  };
}

/** Tout l'instantané, sauf les en-têtes des fichiers. */
export function readPartsWithoutHeaders(rows: SqlRows): Omit<CalendarDataParts, keyof HeaderParts> {
  const schemaVersion = readSchemaVersion(rows);
  return {
    schemaVersion,
    contentFingerprint: readContentFingerprint(rows),
    fixedEntries: rows.all(FIXED_ENTRIES_SQL).map(toFixedEntry),
    temporalSubstitutions: readTemporalSubstitutions(rows, schemaVersion),
    commentTexts: rows.all(COMMENT_SQL, CALENDAR_LANGUAGE, COMMENT_FILE).map(toSectionVariant),
  };
}

/**
 * Lit l'instantané du calendrier dans une base de contenu, en sept requêtes (huit avec la table
 * `temporal_substitutions`).
 * @param rows Accès synchrone à la base (adaptateur `node:sqlite` ou `expo-sqlite`).
 * @throws {ContentDatabaseError} `corrupt` si une valeur n'a pas le type attendu, si l'empreinte
 *   manque, ou si une base au schéma 2 ou plus n'a pas la table `temporal_substitutions`.
 */
export function readCalendarData(rows: SqlRows): CalendarData {
  return assembleCalendarData({ ...readPartsWithoutHeaders(rows), ...readHeaderParts(rows) });
}
