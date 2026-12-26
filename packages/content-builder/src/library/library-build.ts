/**
 * Construction de la bibliothèque : les fiches disent ce qui entre, les sources sont lues, la base est écrite, puis
 * comparée à ses sources. Ne télécharge rien.
 */
import { join } from 'node:path';
import { isPublishableRightsStatus, type TextSource } from '@vigilia/content-schema';
import type { ContentPaths } from '../paths.ts';
import { loadTextSources } from '../text-sources.ts';
import { readSourceBooks } from './bible-sources.ts';
import { CATALOGUE_BIBLES, ROSARY_SOURCE_ID, assignSections, orderLikeVulgate } from './library-catalogue.ts';
import { checkLibrary, type BibleCounts } from './library-check.ts';
import { writeLibrary, type LibraryBible, type LibraryContent } from './library-database.ts';
import { checkRosary } from './rosary-check.ts';
import { composeRosary } from './rosary-texts.ts';
import { readRosarySources } from './word-documents.ts';

/** Bibliothèque à construire. */
export type LibraryBuild = {
  /** Lus : les fiches et content/private. Écrit : `publicLibrary` ou `privateLibrary`. */
  readonly paths: ContentPaths;
  /** « public » : textes au statut publiable. « private » : tout, à ne pas diffuser. */
  readonly kind: LibraryContent['kind'];
  /** Reçoit chaque ligne du compte rendu. */
  readonly report: (line: string) => void;
};

/** Statut de droits d'une source, ou `null` si elle n'entre pas dans cette bibliothèque. */
function readAdmittedStatus(sources: readonly TextSource[], id: string, build: LibraryBuild): string | null {
  const source = sources.find((candidate) => candidate.id === id);
  if (source === undefined) throw new Error(`Fiche absente : content/sources/${id}.json.`);
  if (build.kind === 'private' || isPublishableRightsStatus(source.rightsStatus)) return source.rightsStatus;
  build.report(`${id} : statut « ${source.rightsStatus} », hors de la bibliothèque publique.`);
  return null;
}

const getPrivateDirectory = ({ paths }: LibraryBuild, name: string): string =>
  join(paths.repositoryRoot, 'content', 'private', name);

function readBibles(
  sources: readonly TextSource[],
  build: LibraryBuild,
): Pick<LibraryContent, 'bibles' | 'books'> {
  const bibles = CATALOGUE_BIBLES.flatMap((bible): LibraryBible[] => {
    const rightsStatus = readAdmittedStatus(sources, bible.sourceId, build);
    return rightsStatus === null ? [] : [{ ...bible, rightsStatus }];
  });
  const books = bibles.length > 0 ? readSourceBooks(getPrivateDirectory(build, 'bibles')) : [];
  if (books === null) build.report('Bibles absentes de content/private/bibles : bibliothèque sans Bible.');
  if (books === null || books.length === 0) return { bibles: [], books: [] };
  return { bibles, books: assignSections(orderLikeVulgate(books)) };
}

function readDocuments(sources: readonly TextSource[], build: LibraryBuild): LibraryContent['documents'] {
  if (readAdmittedStatus(sources, ROSARY_SOURCE_ID, build) === null) return {};
  const rosarySources = readRosarySources(getPrivateDirectory(build, 'chapelets'));
  if (rosarySources === null) {
    build.report('Documents absents de content/private/chapelets : bibliothèque sans méditations.');
    return {};
  }
  const rosary = composeRosary(rosarySources);
  const { simplifiedWords, instructions, differences } = checkRosary(rosarySources, rosary);
  build.report(
    `Chapelet : ${simplifiedWords} mots et signes des formes simplifiées retrouvés, dans l'ordre.`,
  );
  const removed = [...instructions].map(([instruction, count]) => `${instruction} (${count})`);
  build.report(`  consignes ôtées : ${removed.join(' ; ')}.`);
  for (const difference of differences) build.report(`  différence : ${difference}`);
  return { rosary: JSON.stringify(rosary) };
}

function describeCounts({ id, books, chapters, verses, glued, ...characters }: BibleCounts): string {
  const { sourceCharacters, storedCharacters, marks, spaces, cuts } = characters;
  const left = glued.length === 0 ? '' : ` Mots collés laissés tels quels : ${glued.join(' ; ')}.`;
  return (
    `${id} : ${books} livres, ${chapters} chapitres, ${verses} versets ; ${sourceCharacters} caractères lus, ` +
    `${storedCharacters} écrits, ${marks} signes d'alinéa et ${spaces} espaces ôtés, ` +
    `${cuts} blancs remis entre deux mots.${left}`
  );
}

/**
 * Construit la bibliothèque. Sources absentes : elle est valide mais vide, pour qu'un clone public construise l'app.
 * @returns Le chemin du fichier écrit.
 * @throws Fiche absente ou fautive, source d'une autre forme, ou base différente de ses sources : rien n'est remplacé.
 */
export function buildLibrary(build: LibraryBuild): string {
  const { paths, kind, report } = build;
  const path = kind === 'private' ? paths.privateLibrary : paths.publicLibrary;
  const sources = loadTextSources(paths.sourcesDirectory);
  const content = { kind, ...readBibles(sources, build), documents: readDocuments(sources, build) };
  writeLibrary(path, content, (database) => {
    for (const counts of checkLibrary(database, content)) report(describeCounts(counts));
  });
  return path;
}
