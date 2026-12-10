/**
 * Non-régression : compare deux bases de contenu texte par texte (ADR 0007, section 7).
 *
 * Les deux bases sont lues vers une forme commune, quel que soit leur schéma :
 * - schéma 0 (phase 0) : `textes`, `calendrier`, `sources` aux colonnes françaises ; la section
 *   `texte` devient `__preamble`, la source `do-francais` devient `do-french` ;
 * - schéma 1 : `texts`, `calendar_entries`, `sources` ;
 * - schéma 2 : les mêmes, plus `temporal_substitutions` (ADR 0008, section 4.4).
 *
 * Clé : (domain, file, section, variantCondition, language). Les `id` ne sont pas comparés.
 * Une clé de la référence absente du candidat doit s'expliquer par une règle d'exclusion.
 * Les remplacements du temporal se comparent quand la référence les a ; une référence plus ancienne
 * (schéma 0 ou 1) n'en a pas : ceux du candidat sont alors comptés, sans être comparés.
 */
import type { DatabaseSync } from 'node:sqlite';
import { PREAMBLE_SECTION_NAME, type TextDomain } from '@vigilia/content-schema';
import {
  matchExclusionRule,
  type ContentExclusions,
  type ExclusionKind,
  type ExclusionMatch,
} from './content-exclusions.ts';

/** Schéma d'une base : 0 (phase 0, noms français), 1 ou 2. */
export type ContentDatabaseSchema = 0 | 1 | 2;

/** Un texte, sous la forme commune aux deux schémas. */
export type ComparableText = {
  domain: TextDomain;
  file: string;
  section: string;
  variantCondition: string;
  language: string;
  position: number;
  isDayDependent: boolean;
  content: string;
  sourceId: string;
  /** Vrai pour une section `texte` de la phase 0, renommée `__preamble`. */
  isRenamedPreamble: boolean;
};

/** Une ligne du calendrier, sous la forme commune. */
export type ComparableCalendarEntry = {
  monthDay: string;
  position: number;
  file: string;
  title: string;
  rank: string;
};

/** Un remplacement du temporal (schéma 2). */
export type ComparableTemporalSubstitution = { fromFile: string; toFile: string; sourceId: string };

/** Une fiche recopiée dans la base, colonnes communes aux deux schémas. */
export type ComparableSource = { id: string; name: string; rightsStatus: string; note: string };

/** Une base lue sous la forme commune. */
export type ComparableDatabase = {
  schemaVersion: ContentDatabaseSchema;
  texts: ComparableText[];
  calendarEntries: ComparableCalendarEntry[];
  sources: ComparableSource[];
  /** Remplacements du temporal, triés par fichier remplacé ; `null` avant le schéma 2. */
  temporalSubstitutions: ComparableTemporalSubstitution[] | null;
};

/** Section d'un fichier sans en-tête, en phase 0. */
const PHASE_0_PREAMBLE_SECTION_NAME = 'texte';

/** Identifiants de source renommés en phase 1. */
const RENAMED_SOURCE_IDS: Record<string, string> = { 'do-francais': 'do-french' };

function hasTable(database: DatabaseSync, table: string): boolean {
  return (
    database.prepare("SELECT 1 AS found FROM sqlite_master WHERE type = 'table' AND name = ?").get(table) !==
    undefined
  );
}

/**
 * Reconnaît le schéma d'une base par `PRAGMA user_version` et ses tables.
 * @param database Base ouverte en lecture.
 * @returns 0 (phase 0), 1 ou 2.
 * @throws Error si la base n'a aucun de ces schémas (une version future comprise).
 */
export function detectContentDatabaseSchema(database: DatabaseSync): ContentDatabaseSchema {
  const version = Number(database.prepare('PRAGMA user_version').get()?.user_version);
  if (version === 2 && hasTable(database, 'temporal_substitutions') && hasTable(database, 'texts')) return 2;
  if (version === 1 && hasTable(database, 'texts')) return 1;
  if (version === 0 && hasTable(database, 'textes')) return 0;
  throw new Error(
    `Schéma inconnu (user_version ${version}) : ni « textes » (phase 0), ni « texts » (version 1), ` +
      'ni « texts » et « temporal_substitutions » (version 2).',
  );
}

function renameSourceId(sourceId: string): string {
  return RENAMED_SOURCE_IDS[sourceId] ?? sourceId;
}

function readSchema0Texts(database: DatabaseSync): ComparableText[] {
  return database
    .prepare(
      'SELECT domaine, fichier, section, condition, ordre, langue, dynamique, contenu, source_id FROM textes',
    )
    .all()
    .map((row) => {
      const section = String(row.section);
      const isRenamedPreamble = section === PHASE_0_PREAMBLE_SECTION_NAME;
      return {
        domain: String(row.domaine) as TextDomain,
        file: String(row.fichier),
        section: isRenamedPreamble ? PREAMBLE_SECTION_NAME : section,
        variantCondition: String(row.condition),
        language: String(row.langue),
        position: Number(row.ordre),
        isDayDependent: Number(row.dynamique) === 1,
        content: String(row.contenu),
        sourceId: renameSourceId(String(row.source_id)),
        isRenamedPreamble,
      };
    });
}

function readSchema0(database: DatabaseSync): ComparableDatabase {
  const calendarEntries = database
    .prepare('SELECT jour, ordre, fichier, titre, rang FROM calendrier ORDER BY jour, ordre')
    .all()
    .map((row) => ({
      monthDay: String(row.jour),
      position: Number(row.ordre),
      file: String(row.fichier),
      title: String(row.titre),
      rank: String(row.rang),
    }));
  const sources = database
    .prepare('SELECT id, nom, statut, note FROM sources ORDER BY id')
    .all()
    .map((row) => ({
      id: renameSourceId(String(row.id)),
      name: String(row.nom),
      rightsStatus: String(row.statut),
      note: String(row.note),
    }));
  return {
    schemaVersion: 0,
    texts: readSchema0Texts(database),
    calendarEntries,
    sources,
    temporalSubstitutions: null,
  };
}

function readTextsOfCurrentSchemas(database: DatabaseSync): ComparableText[] {
  return database
    .prepare(
      `SELECT domain, file, section, variant_condition, language, position, is_day_dependent, content, source_id
       FROM texts`,
    )
    .all()
    .map((row) => ({
      domain: String(row.domain) as TextDomain,
      file: String(row.file),
      section: String(row.section),
      variantCondition: String(row.variant_condition),
      language: String(row.language),
      position: Number(row.position),
      isDayDependent: Number(row.is_day_dependent) === 1,
      content: String(row.content),
      sourceId: String(row.source_id),
      isRenamedPreamble: false,
    }));
}

function readTemporalSubstitutions(database: DatabaseSync): ComparableTemporalSubstitution[] {
  return database
    .prepare('SELECT from_file, to_file, source_id FROM temporal_substitutions ORDER BY from_file')
    .all()
    .map((row) => ({
      fromFile: String(row.from_file),
      toFile: String(row.to_file),
      sourceId: String(row.source_id),
    }));
}

/** Lit une base au schéma 1 ou 2 (mêmes tables, plus `temporal_substitutions` au schéma 2). */
function readCurrentSchemas(database: DatabaseSync, schemaVersion: 1 | 2): ComparableDatabase {
  const calendarEntries = database
    .prepare(
      'SELECT month_day, position, file, title, rank FROM calendar_entries ORDER BY month_day, position',
    )
    .all()
    .map((row) => ({
      monthDay: String(row.month_day),
      position: Number(row.position),
      file: String(row.file),
      title: String(row.title),
      rank: String(row.rank),
    }));
  const sources = database
    .prepare('SELECT id, name, rights_status, note FROM sources ORDER BY id')
    .all()
    .map((row) => ({
      id: String(row.id),
      name: String(row.name),
      rightsStatus: String(row.rights_status),
      note: String(row.note),
    }));
  return {
    schemaVersion,
    texts: readTextsOfCurrentSchemas(database),
    calendarEntries,
    sources,
    temporalSubstitutions: schemaVersion === 2 ? readTemporalSubstitutions(database) : null,
  };
}

/**
 * Lit une base de schéma 0, 1 ou 2 sous la forme commune.
 * @param database Base ouverte en lecture.
 */
export function readComparableDatabase(database: DatabaseSync): ComparableDatabase {
  const schemaVersion = detectContentDatabaseSchema(database);
  return schemaVersion === 0 ? readSchema0(database) : readCurrentSchemas(database, schemaVersion);
}

/** Clé stable d'un texte. */
export type ComparableTextKey = Pick<
  ComparableText,
  'domain' | 'file' | 'section' | 'variantCondition' | 'language'
>;

function describeKey(key: ComparableTextKey): string {
  return JSON.stringify([key.domain, key.file, key.section, key.variantCondition, key.language]);
}

function toKey(text: ComparableText): ComparableTextKey {
  return {
    domain: text.domain,
    file: text.file,
    section: text.section,
    variantCondition: text.variantCondition,
    language: text.language,
  };
}

/** Champs comparés sur une clé commune. */
const COMPARED_TEXT_FIELDS = ['content', 'position', 'isDayDependent', 'sourceId'] as const;

/** Une clé exclue du candidat, et la règle qui l'explique. */
export type ExcludedTextKey = ComparableTextKey & { kind: ExclusionKind; element: string; reason: string };

/** Résultat d'une comparaison. */
export type ContentDatabaseComparison = {
  summary: {
    referenceSchemaVersion: ContentDatabaseSchema;
    candidateSchemaVersion: ContentDatabaseSchema;
    referenceTextCount: number;
    candidateTextCount: number;
    identicalTextCount: number;
    /** Parmi les textes identiques : sections `texte` de la phase 0, devenues `__preamble`. */
    renamedPreambleCount: number;
    excludedTextCount: number;
    excludedTextCounts: Record<ExclusionKind, number>;
    excludedTextCountsByLanguage: Record<string, number>;
    excludedTextCountsByElement: { kind: ExclusionKind; element: string; count: number }[];
    missingTextCount: number;
    addedTextCount: number;
    changedTextCount: number;
    /** Textes du candidat visés par une règle d'exclusion : ils n'auraient pas dû y entrer. */
    presentButExcludedTextCount: number;
    calendar: {
      referenceEntryCount: number;
      candidateEntryCount: number;
      identicalEntryCount: number;
      differentEntryCount: number;
    };
    /**
     * Remplacements du temporal : nombres de chaque base (`null` avant le schéma 2). Comparés seulement
     * si la référence les a ; sinon, `identicalCount` et `differentCount` valent 0.
     */
    temporalSubstitutions: {
      referenceCount: number | null;
      candidateCount: number | null;
      identicalCount: number;
      differentCount: number;
    };
    /** Pour information : une fiche peut changer sans régression (la note de do-latin, par exemple). */
    sourceDifferenceCount: number;
  };
  details: {
    missing: ComparableText[];
    added: ComparableText[];
    changed: { reference: ComparableText; candidate: ComparableText; fields: string[] }[];
    presentButExcluded: ExcludedTextKey[];
    excluded: ExcludedTextKey[];
    calendarDifferences: {
      monthDay: string;
      position: number;
      reference: ComparableCalendarEntry | null;
      candidate: ComparableCalendarEntry | null;
    }[];
    sourceDifferences: { id: string; field: string; reference: string | null; candidate: string | null }[];
    temporalSubstitutionDifferences: {
      fromFile: string;
      reference: ComparableTemporalSubstitution | null;
      candidate: ComparableTemporalSubstitution | null;
    }[];
  };
  /**
   * Vrai seulement si `missing`, `added`, `changed` et `presentButExcluded` sont vides, le calendrier
   * identique et les remplacements du temporal identiques (quand la référence en a).
   */
  isSuccessful: boolean;
};

function compareCalendars(
  reference: ComparableCalendarEntry[],
  candidate: ComparableCalendarEntry[],
): {
  identicalEntryCount: number;
  differences: ContentDatabaseComparison['details']['calendarDifferences'];
} {
  const describeEntryKey = (entry: ComparableCalendarEntry) => `${entry.monthDay}#${entry.position}`;
  const candidateByKey = new Map(candidate.map((entry) => [describeEntryKey(entry), entry]));
  const referenceKeys = new Set(reference.map(describeEntryKey));
  let identicalEntryCount = 0;
  const differences: ContentDatabaseComparison['details']['calendarDifferences'] = [];
  for (const entry of reference) {
    const other = candidateByKey.get(describeEntryKey(entry)) ?? null;
    if (other && JSON.stringify(other) === JSON.stringify(entry)) identicalEntryCount++;
    else
      differences.push({
        monthDay: entry.monthDay,
        position: entry.position,
        reference: entry,
        candidate: other,
      });
  }
  for (const entry of candidate) {
    if (referenceKeys.has(describeEntryKey(entry))) continue;
    differences.push({
      monthDay: entry.monthDay,
      position: entry.position,
      reference: null,
      candidate: entry,
    });
  }
  return { identicalEntryCount, differences };
}

type TemporalSubstitutionDifference =
  ContentDatabaseComparison['details']['temporalSubstitutionDifferences'][number];

/**
 * Compare les remplacements du temporal, par fichier remplacé. Une référence sans table (schéma 0 ou
 * 1) ne compare rien ; un candidat sans table face à une référence qui en a les perd tous.
 */
function compareTemporalSubstitutions(
  reference: ComparableTemporalSubstitution[] | null,
  candidate: ComparableTemporalSubstitution[] | null,
): { identicalCount: number; differences: TemporalSubstitutionDifference[] } {
  if (reference === null) return { identicalCount: 0, differences: [] };
  const candidateByFile = new Map((candidate ?? []).map((entry) => [entry.fromFile, entry]));
  const fromFiles = [...new Set([...reference.map((entry) => entry.fromFile), ...candidateByFile.keys()])];
  const referenceByFile = new Map(reference.map((entry) => [entry.fromFile, entry]));
  const differences: TemporalSubstitutionDifference[] = [];
  let identicalCount = 0;
  for (const fromFile of fromFiles.sort()) {
    const before = referenceByFile.get(fromFile) ?? null;
    const after = candidateByFile.get(fromFile) ?? null;
    if (JSON.stringify(before) === JSON.stringify(after)) identicalCount++;
    else differences.push({ fromFile, reference: before, candidate: after });
  }
  return { identicalCount, differences };
}

function compareSources(
  reference: ComparableSource[],
  candidate: ComparableSource[],
): ContentDatabaseComparison['details']['sourceDifferences'] {
  const differences: ContentDatabaseComparison['details']['sourceDifferences'] = [];
  const candidateById = new Map(candidate.map((source) => [source.id, source]));
  const ids = [
    ...new Set([...reference.map((source) => source.id), ...candidate.map((source) => source.id)]),
  ].sort();
  const referenceById = new Map(reference.map((source) => [source.id, source]));
  for (const id of ids) {
    const before = referenceById.get(id);
    const after = candidateById.get(id);
    for (const field of ['name', 'rightsStatus', 'note'] as const) {
      const referenceValue = before?.[field] ?? null;
      const candidateValue = after?.[field] ?? null;
      if (referenceValue !== candidateValue) {
        differences.push({ id, field, reference: referenceValue, candidate: candidateValue });
      }
    }
  }
  return differences;
}

type ComparisonDetails = ContentDatabaseComparison['details'];
type ComparisonSummary = ContentDatabaseComparison['summary'];

/** Comptes des textes de la référence absents du candidat et expliqués par une règle. */
type ExclusionTally = {
  byKind: Record<ExclusionKind, number>;
  byLanguage: Record<string, number>;
  byElement: Map<string, { kind: ExclusionKind; element: string; count: number }>;
};

/** Note un texte de la référence retiré du candidat par une règle. */
function tallyExcludedText(
  tally: ExclusionTally,
  details: ComparisonDetails,
  text: ComparableText,
  match: ExclusionMatch,
): void {
  details.excluded.push({ ...toKey(text), ...match });
  tally.byKind[match.kind]++;
  tally.byLanguage[text.language] = (tally.byLanguage[text.language] ?? 0) + 1;
  const elementKey = `${match.kind}\u0000${match.element}`;
  const elementCount = tally.byElement.get(elementKey) ?? {
    kind: match.kind,
    element: match.element,
    count: 0,
  };
  elementCount.count++;
  tally.byElement.set(elementKey, elementCount);
}

/**
 * Compare les textes, clé par clé, et remplit `details`.
 * @returns Les comptes des textes identiques et des textes exclus.
 */
function compareTexts(
  reference: readonly ComparableText[],
  candidate: readonly ComparableText[],
  exclusions: ContentExclusions,
  details: ComparisonDetails,
): { identicalTextCount: number; renamedPreambleCount: number; tally: ExclusionTally } {
  const candidateByKey = new Map(candidate.map((text) => [describeKey(text), text]));
  const referenceKeys = new Set(reference.map((text) => describeKey(text)));
  const tally: ExclusionTally = {
    byKind: { file: 0, sectionName: 0, section: 0 },
    byLanguage: {},
    byElement: new Map(),
  };
  let identicalTextCount = 0;
  let renamedPreambleCount = 0;
  for (const text of reference) {
    const other = candidateByKey.get(describeKey(text));
    if (!other) {
      const match = matchExclusionRule(exclusions, text);
      if (match) tallyExcludedText(tally, details, text, match);
      else details.missing.push(text);
      continue;
    }
    const fields = COMPARED_TEXT_FIELDS.filter((field) => text[field] !== other[field]);
    if (fields.length > 0) {
      details.changed.push({ reference: text, candidate: other, fields: [...fields] });
      continue;
    }
    identicalTextCount++;
    if (text.isRenamedPreamble) renamedPreambleCount++;
  }
  for (const text of candidate) {
    const match = matchExclusionRule(exclusions, text);
    if (match) details.presentButExcluded.push({ ...toKey(text), ...match });
    if (!referenceKeys.has(describeKey(text))) details.added.push(text);
  }
  return { identicalTextCount, renamedPreambleCount, tally };
}

/** Chiffres d'une comparaison, à partir de ses détails. */
function summarizeComparison(
  reference: ComparableDatabase,
  candidate: ComparableDatabase,
  details: ComparisonDetails,
  texts: ReturnType<typeof compareTexts>,
  identical: { calendarEntryCount: number; temporalSubstitutionCount: number },
): ComparisonSummary {
  return {
    referenceSchemaVersion: reference.schemaVersion,
    candidateSchemaVersion: candidate.schemaVersion,
    referenceTextCount: reference.texts.length,
    candidateTextCount: candidate.texts.length,
    identicalTextCount: texts.identicalTextCount,
    renamedPreambleCount: texts.renamedPreambleCount,
    excludedTextCount: details.excluded.length,
    excludedTextCounts: texts.tally.byKind,
    excludedTextCountsByLanguage: texts.tally.byLanguage,
    excludedTextCountsByElement: [...texts.tally.byElement.values()],
    missingTextCount: details.missing.length,
    addedTextCount: details.added.length,
    changedTextCount: details.changed.length,
    presentButExcludedTextCount: details.presentButExcluded.length,
    calendar: {
      referenceEntryCount: reference.calendarEntries.length,
      candidateEntryCount: candidate.calendarEntries.length,
      identicalEntryCount: identical.calendarEntryCount,
      differentEntryCount: details.calendarDifferences.length,
    },
    temporalSubstitutions: {
      referenceCount: reference.temporalSubstitutions?.length ?? null,
      candidateCount: candidate.temporalSubstitutions?.length ?? null,
      identicalCount: identical.temporalSubstitutionCount,
      differentCount: details.temporalSubstitutionDifferences.length,
    },
    sourceDifferenceCount: details.sourceDifferences.length,
  };
}

function isComparisonSuccessful(details: ComparisonDetails): boolean {
  return (
    details.missing.length === 0 &&
    details.added.length === 0 &&
    details.changed.length === 0 &&
    details.presentButExcluded.length === 0 &&
    details.calendarDifferences.length === 0 &&
    details.temporalSubstitutionDifferences.length === 0
  );
}

/**
 * Compare une base candidate à une base de référence, texte par texte.
 * @param reference Base de référence (par exemple celle de la phase 0).
 * @param candidate Base à contrôler.
 * @param exclusions Règles de tri de divinum-officium.json, qui expliquent les textes retirés.
 * @returns Les chiffres, les détails des écarts, et `isSuccessful`.
 */
export function compareContentDatabases(
  reference: ComparableDatabase,
  candidate: ComparableDatabase,
  exclusions: ContentExclusions,
): ContentDatabaseComparison {
  const details: ComparisonDetails = {
    missing: [],
    added: [],
    changed: [],
    presentButExcluded: [],
    excluded: [],
    calendarDifferences: [],
    sourceDifferences: [],
    temporalSubstitutionDifferences: [],
  };
  const texts = compareTexts(reference.texts, candidate.texts, exclusions, details);
  const calendar = compareCalendars(reference.calendarEntries, candidate.calendarEntries);
  const substitutions = compareTemporalSubstitutions(
    reference.temporalSubstitutions,
    candidate.temporalSubstitutions,
  );
  details.calendarDifferences = calendar.differences;
  details.sourceDifferences = compareSources(reference.sources, candidate.sources);
  details.temporalSubstitutionDifferences = substitutions.differences;
  const identical = {
    calendarEntryCount: calendar.identicalEntryCount,
    temporalSubstitutionCount: substitutions.identicalCount,
  };
  return {
    summary: summarizeComparison(reference, candidate, details, texts, identical),
    details,
    isSuccessful: isComparisonSuccessful(details),
  };
}
