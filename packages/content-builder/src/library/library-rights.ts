/** Contrôle des droits de la bibliothèque publique, pour « npm run verifier-droits ». */
import { DatabaseSync } from 'node:sqlite';
import {
  LIBRARY_DATABASE_SCHEMA_VERSION,
  isPublishableRightsStatus,
  type TextSource,
} from '@vigilia/content-schema';
import * as z from 'zod';
import { describeError } from '../errors.ts';
import { DOCUMENT_SOURCE_IDS } from './library-catalogue.ts';

const LABEL = 'content/build/bibliotheque.sqlite';
const REMEDY = 'Reconstruis-la : npm run contenu:bibliotheque.';

/** Problèmes trouvés, et ce que la bibliothèque contient. */
export type LibraryRightsReport = {
  readonly problems: readonly string[];
  readonly verseCount: number;
  readonly documentCount: number;
};

const versionSchema = z.object({ user_version: z.number() });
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
  if (isPublishableRightsStatus(source.rightsStatus)) return null;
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

function checkDocuments(names: readonly string[], sources: readonly TextSource[]): string[] {
  return names.flatMap((name) => {
    const problem = describeSourceProblem(sources, DOCUMENT_SOURCE_IDS[name]);
    return problem === null ? [] : [`document « ${name} », ${problem}`];
  });
}

function checkOpenLibrary(database: DatabaseSync, sources: readonly TextSource[]): LibraryRightsReport {
  const { user_version: version } = versionSchema.parse(database.prepare('PRAGMA user_version').get());
  if (version !== LIBRARY_DATABASE_SCHEMA_VERSION) {
    const problem = `schéma version ${version}, attendu ${LIBRARY_DATABASE_SCHEMA_VERSION}`;
    return { problems: [problem], verseCount: 0, documentCount: 0 };
  }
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
  return {
    problems: [
      ...(kind?.value === 'public' ? [] : [`genre « ${kind?.value ?? 'absent'} », attendu « public »`]),
      ...checkBibles(database, sources),
      ...verses
        .filter(({ known }) => known === 0)
        .map(
          ({ bible, verses: count }) => `${count} verset(s) de « ${bible} », absente de la table des Bibles`,
        ),
      ...checkDocuments(names, sources),
    ],
    verseCount: verses.reduce((total, { verses: count }) => total + count, 0),
    documentCount: names.length,
  };
}

/**
 * Contrôle content/build/bibliotheque.sqlite : genre public, et rien sans fiche au statut publiable.
 * @param path Fichier de la bibliothèque.
 * @param sources Fiches valides de content/sources.
 */
export function checkPublicLibrary(path: string, sources: readonly TextSource[]): LibraryRightsReport {
  let database: DatabaseSync | undefined;
  try {
    database = new DatabaseSync(path, { readOnly: true });
    const report = checkOpenLibrary(database, sources);
    return { ...report, problems: report.problems.map((problem) => `${LABEL} : ${problem}. ${REMEDY}`) };
  } catch (error) {
    const problem = `${LABEL} : bibliothèque illisible (${describeError(error)}). ${REMEDY}`;
    return { problems: [problem], verseCount: 0, documentCount: 0 };
  } finally {
    database?.close();
  }
}
