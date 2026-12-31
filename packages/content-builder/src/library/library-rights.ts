/** Contrôle des droits de la bibliothèque publique et de la base des livres, pour « npm run verifier-droits ». */
import { basename } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  LIBRARY_DATABASE_SCHEMA,
  LIBRARY_DATABASE_SCHEMA_VERSION,
  isPublishableRightsStatus,
  type TextSource,
} from '@vigilia/content-schema';
import * as z from 'zod';
import { checkSchemaObjects, checkStorageLayout, readPragmaNumber } from '../database-layout.ts';
import { describeError } from '../errors.ts';
import { checkLinkTables, isLinkTable } from '../links/check-link-tables.ts';
import {
  claimDocument,
  describeSource,
  SOURCES_DOCUMENT,
  storedSourcesSchema,
  type StoredSource,
} from './stored-sources.ts';

const REMEDY = 'Reconstruis-la : npm run contenu:bibliotheque.';

/** Nom d'une base dans les messages : « content/build/livres.sqlite ». */
const nameBase = (path: string): string => `content/build/${basename(path)}`;
const describeProblem = (path: string, problem: string): string =>
  `${nameBase(path)} : ${problem}. ${REMEDY}`;

/** Problèmes trouvés, et ce que la bibliothèque contient ; la liste de ses sources n'est pas un document de plus. */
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

/** Ce qui empêche les textes d'une source d'être publiés, ou `null`. */
function describeSourceProblem(sources: readonly TextSource[], sourceId: string): string | null {
  const source = sources.find(({ id }) => id === sourceId);
  if (source === undefined) return `aucune fiche valide « ${sourceId} »`;
  if (isPublishableRightsStatus(source.rightsStatus)) return null;
  return `fiche « ${source.id} » au statut « ${source.rightsStatus} » : non publiable`;
}

function checkBibles(
  database: DatabaseSync,
  stored: readonly StoredSource[],
  sources: readonly TextSource[],
): string[] {
  const bibles = bibleRowsSchema.parse(
    database.prepare('SELECT id, source_id, rights_status FROM bibles').all(),
  );
  return bibles.flatMap(({ id, source_id: sourceId, rights_status: storedStatus }) => {
    const problem = describeSourceProblem(sources, sourceId);
    if (problem !== null) return [`Bible « ${id} », ${problem}`];
    const status = sources.find((source) => source.id === sourceId)?.rightsStatus;
    if (storedStatus !== status) {
      return [`Bible « ${id} » au statut « ${storedStatus} », « ${String(status)} » dans sa fiche`];
    }
    if (stored.some((source) => source.id === sourceId)) return [];
    return [`Bible « ${id} », dont la source « ${sourceId} » manque au document « ${SOURCES_DOCUMENT} »`];
  });
}

/** Sources que la bibliothèque nomme elle-même ; l'app les cite dans « Sources et licences ». */
function readStoredSources(database: DatabaseSync): readonly StoredSource[] {
  const row = z
    .object({ content: z.string() })
    .optional()
    .parse(database.prepare('SELECT content FROM documents WHERE name = ?').get(SOURCES_DOCUMENT));
  return row === undefined ? [] : storedSourcesSchema.parse(JSON.parse(row.content));
}

/** Champs d'une source qui ne sont plus ceux de sa fiche. */
function listStaleFields(stored: StoredSource, sheet: TextSource): string[] {
  const before: Readonly<Record<string, unknown>> = stored;
  const now: Readonly<Record<string, unknown>> = describeSource(sheet, stored.documents);
  return [...new Set([...Object.keys(before), ...Object.keys(now)])].filter(
    (field) => JSON.stringify(before[field]) !== JSON.stringify(now[field]),
  );
}

/** Chaque source nommée est publiable d'après sa fiche d'aujourd'hui, et citée comme elle. */
function checkStoredSources(stored: readonly StoredSource[], sources: readonly TextSource[]): string[] {
  return stored.flatMap((entry) => {
    const problem = describeSourceProblem(sources, entry.id);
    if (problem !== null) return [`source « ${entry.id} », ${problem}`];
    const sheet = sources.find(({ id }) => id === entry.id);
    const staleFields = sheet === undefined ? [] : listStaleFields(entry, sheet);
    if (staleFields.length === 0) return [];
    return [`source « ${entry.id} » différente de sa fiche (${staleFields.join(', ')})`];
  });
}

/** Un document que nulle source ne revendique n'a pas de fiche. */
function checkDocuments(names: readonly string[], stored: readonly StoredSource[]): string[] {
  const claimed = new Set(stored.flatMap(({ documents }) => documents));
  return names
    .filter((name) => !isLinkTable(name) && !claimed.has(claimDocument(name)))
    .map((name) => `document « ${name} », sans fiche : aucune source ne le nomme`);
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
    return [describeProblem(path, `schéma version ${version}, attendu ${LIBRARY_DATABASE_SCHEMA_VERSION}`)];
  }
  const checked = { database, path, label: nameBase(path), remedy: REMEDY };
  return [
    ...checkSchemaObjects(checked, { sql: LIBRARY_DATABASE_SCHEMA, version }),
    ...checkStorageLayout(checked),
  ];
}

function checkOpenLibrary(
  database: DatabaseSync,
  path: string,
  sources: readonly TextSource[],
): LibraryRightsReport {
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
    .map(({ name }) => name)
    .filter((name) => name !== SOURCES_DOCUMENT);
  const stored = readStoredSources(database);
  return {
    problems: [
      ...(kind?.value === 'public' ? [] : [`genre « ${kind?.value ?? 'absent'} », attendu « public »`]),
      ...checkBibles(database, stored, sources),
      ...verses
        .filter(({ known }) => known === 0)
        .map(
          ({ bible, verses: count }) => `${count} verset(s) de « ${bible} », absente de la table des Bibles`,
        ),
      ...checkStoredSources(stored, sources),
      ...checkDocuments(names, stored),
      ...checkLinkTables(database),
    ].map((problem) => describeProblem(path, problem)),
    verseCount: verses.reduce((total, { verses: count }) => total + count, 0),
    documentCount: names.length,
  };
}

/**
 * Contrôle une base de textes, content/build/bibliotheque.sqlite ou livres.sqlite : genre public, rien sans fiche au statut publiable, rien hors des tables.
 * @param path Fichier de la base.
 * @param sources Fiches valides de content/sources.
 */
export function checkPublicLibrary(path: string, sources: readonly TextSource[]): LibraryRightsReport {
  let database: DatabaseSync | undefined;
  try {
    database = new DatabaseSync(path, { readOnly: true });
    const layoutProblems = listLayoutProblems(database, path);
    return layoutProblems.length > 0 ? stopCheck(layoutProblems) : checkOpenLibrary(database, path, sources);
  } catch (error) {
    return stopCheck([describeProblem(path, `bibliothèque illisible (${describeError(error)})`)]);
  } finally {
    database?.close();
  }
}
