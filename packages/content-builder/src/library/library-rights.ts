/** Contrôle des droits de la bibliothèque publique, pour « npm run verifier-droits ». */
import { DatabaseSync } from 'node:sqlite';
import {
  LIBRARY_DATABASE_SCHEMA,
  LIBRARY_DATABASE_SCHEMA_VERSION,
  isAdmittedRightsStatus,
  type TextSource,
} from '@vigilia/content-schema';
import * as z from 'zod';
import { checkSchemaObjects, checkStorageLayout, readPragmaNumber } from '../database-layout.ts';
import { describeError } from '../errors.ts';
import { DOCUMENT_SOURCE_IDS } from './library-catalogue.ts';
import { claimDocument, SOURCES_DOCUMENT, storedSourcesSchema, type StoredSource } from './stored-sources.ts';

const LABEL = 'content/build/bibliotheque.sqlite';
const REMEDY = 'Reconstruis-la : npm run contenu:bibliotheque.';

const describeProblem = (problem: string): string => `${LABEL} : ${problem}. ${REMEDY}`;

/** Problèmes trouvés, et ce que la bibliothèque contient. */
export type LibraryRightsReport = {
  readonly problems: readonly string[];
  readonly verseCount: number;
  readonly documentCount: number;
};

const metadataSchema = z.object({ value: z.string() }).optional();
const bibleRowsSchema = z.array(
  z.object({ id: z.string(), source_id: z.string(), rights_status: z.string() }),
);
const verseRowsSchema = z.array(z.object({ bible: z.string(), verses: z.number(), known: z.number() }));
const documentRowsSchema = z.array(z.object({ name: z.string() }));

/** Ce qui empêche un texte d'être publié, ou `null`. */
function describeSourceProblem(sources: readonly TextSource[], sourceId: string | undefined): string | null {
  const source = sources.find(({ id }) => id === sourceId);
  if (source === undefined) return `aucune fiche valide${sourceId === undefined ? '' : ` « ${sourceId} »`}`;
  if (isAdmittedRightsStatus(source.rightsStatus)) return null;
  return `fiche « ${source.id} » au statut « ${source.rightsStatus} » : non publiable`;
}

function checkBibles(database: DatabaseSync, sources: readonly TextSource[]): string[] {
  const bibles = bibleRowsSchema.parse(
    database.prepare('SELECT id, source_id, rights_status FROM bibles').all(),
  );
  return bibles.flatMap(({ id, source_id: sourceId, rights_status: storedStatus }) => {
    const problem = describeSourceProblem(sources, sourceId);
    if (problem !== null) return [`Bible « ${id} », ${problem}`];
    const status = sources.find((source) => source.id === sourceId)?.rightsStatus;
    if (storedStatus === status) return [];
    return [`Bible « ${id} » au statut « ${storedStatus} », « ${String(status)} » dans sa fiche`];
  });
}

/** Sources que la bibliothèque assemblée nomme elle-même ; aucune dans l'autre construction. */
function readStoredSources(database: DatabaseSync): readonly StoredSource[] {
  const row = z
    .object({ content: z.string() })
    .optional()
    .parse(database.prepare('SELECT content FROM documents WHERE name = ?').get(SOURCES_DOCUMENT));
  return row === undefined ? [] : storedSourcesSchema.parse(JSON.parse(row.content));
}

/** Chaque source nommée est admise par sa fiche d'aujourd'hui, au même statut. */
function checkStoredSources(stored: readonly StoredSource[], sources: readonly TextSource[]): string[] {
  return stored.flatMap(({ id, rightsStatus }) => {
    const problem = describeSourceProblem(sources, id);
    if (problem !== null) return [`source « ${id} », ${problem}`];
    const status = sources.find((source) => source.id === id)?.rightsStatus;
    if (rightsStatus === status) return [];
    return [`source « ${id} » au statut « ${rightsStatus} », « ${String(status)} » dans sa fiche`];
  });
}

function checkDocuments(
  names: readonly string[],
  stored: readonly StoredSource[],
  sources: readonly TextSource[],
): string[] {
  const claimed = new Set(stored.flatMap(({ documents }) => documents));
  return names.flatMap((name) => {
    if (claimed.has(claimDocument(name)) || (name === SOURCES_DOCUMENT && stored.length > 0)) return [];
    const problem = describeSourceProblem(sources, DOCUMENT_SOURCE_IDS[name]);
    return problem === null ? [] : [`document « ${name} », ${problem}`];
  });
}

/** Contrôle arrêté avant de lire les textes : les problèmes seulement. */
const stopCheck = (problems: readonly string[]): LibraryRightsReport => ({
  problems,
  verseCount: 0,
  documentCount: 0,
});

/** Version du schéma, puis ses tables et aucun octet de plus : un texte effacé reste dans les pages libres. */
function listLayoutProblems(database: DatabaseSync, path: string): string[] {
  const version = readPragmaNumber(database, 'user_version');
  if (version !== LIBRARY_DATABASE_SCHEMA_VERSION) {
    return [describeProblem(`schéma version ${version}, attendu ${LIBRARY_DATABASE_SCHEMA_VERSION}`)];
  }
  const checked = { database, path, label: LABEL, remedy: REMEDY };
  return [
    ...checkSchemaObjects(checked, { sql: LIBRARY_DATABASE_SCHEMA, version }),
    ...checkStorageLayout(checked),
  ];
}

function checkOpenLibrary(database: DatabaseSync, sources: readonly TextSource[]): LibraryRightsReport {
  const kind = metadataSchema.parse(database.prepare("SELECT value FROM metadata WHERE name = 'kind'").get());
  const verses = verseRowsSchema.parse(
    database
      .prepare(
        `SELECT bible, COUNT(*) AS verses, bible IN (SELECT id FROM bibles) AS known
        FROM verses GROUP BY bible ORDER BY bible`,
      )
      .all(),
  );
  const names = documentRowsSchema
    .parse(database.prepare('SELECT name FROM documents ORDER BY name').all())
    .map(({ name }) => name);
  const stored = readStoredSources(database);
  return {
    problems: [
      ...(kind?.value === 'public' ? [] : [`genre « ${kind?.value ?? 'absent'} », attendu « public »`]),
      ...checkBibles(database, sources),
      ...verses
        .filter(({ known }) => known === 0)
        .map(
          ({ bible, verses: count }) => `${count} verset(s) de « ${bible} », absente de la table des Bibles`,
        ),
      ...checkStoredSources(stored, sources),
      ...checkDocuments(names, stored, sources),
    ].map(describeProblem),
    verseCount: verses.reduce((total, { verses: count }) => total + count, 0),
    documentCount: names.length,
  };
}

/**
 * Contrôle content/build/bibliotheque.sqlite : genre public, rien sans fiche au statut admis, rien hors des tables.
 * @param path Fichier de la bibliothèque.
 * @param sources Fiches valides de content/sources.
 */
export function checkPublicLibrary(path: string, sources: readonly TextSource[]): LibraryRightsReport {
  let database: DatabaseSync | undefined;
  try {
    database = new DatabaseSync(path, { readOnly: true });
    const layoutProblems = listLayoutProblems(database, path);
    return layoutProblems.length > 0 ? stopCheck(layoutProblems) : checkOpenLibrary(database, sources);
  } catch (error) {
    return stopCheck([describeProblem(`bibliothèque illisible (${describeError(error)})`)]);
  } finally {
    database?.close();
  }
}
