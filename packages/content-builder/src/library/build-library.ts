// Script « contenu:bibliotheque » :
// npm run contenu:bibliotheque               → content/build/bibliotheque.sqlite : textes au statut publiable
// npm run contenu:bibliotheque -- --prive    → content/private/bibliotheque.sqlite : tout, à ne pas diffuser
// Lit content/private/bibles et content/private/chapelets, et les fiches de content/sources. Ne télécharge rien.
// Sources absentes : bibliothèque valide mais vide, pour qu'un clone public construise l'app.
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { isPublishableRightsStatus, type TextSource } from '@vigilia/content-schema';
import { readScopeArgument, runOrExit } from '../command-line.ts';
import { DEFAULT_CONTENT_PATHS, describeRepositoryPath } from '../paths.ts';
import { loadTextSources } from '../text-sources.ts';
import { readSourceBooks } from './bible-sources.ts';
import { CATALOGUE_BIBLES, ROSARY_SOURCE_ID, assignSections, orderLikeVulgate } from './library-catalogue.ts';
import { checkLibrary, type BibleCounts } from './library-check.ts';
import { writeLibrary, type LibraryBible, type LibraryContent } from './library-database.ts';
import { checkRosary } from './rosary-check.ts';
import { composeRosary } from './rosary-texts.ts';
import { readRosarySources } from './word-documents.ts';

const USAGE = 'Usage : npm run contenu:bibliotheque [-- --prive]';

type Kind = LibraryContent['kind'];

const contentDirectory = join(DEFAULT_CONTENT_PATHS.repositoryRoot, 'content');
const privateDirectory = join(contentDirectory, 'private');

/** Statut de droits d'une source, ou `null` si elle n'entre pas dans cette bibliothèque. */
function readAdmittedStatus(sources: readonly TextSource[], id: string, kind: Kind): string | null {
  const source = sources.find((candidate) => candidate.id === id);
  if (source === undefined) throw new Error(`Fiche absente : content/sources/${id}.json.`);
  if (kind === 'private' || isPublishableRightsStatus(source.rightsStatus)) return source.rightsStatus;
  console.log(`${id} : statut « ${source.rightsStatus} », hors de la bibliothèque publique.`);
  return null;
}

function readBibles(sources: readonly TextSource[], kind: Kind): Pick<LibraryContent, 'bibles' | 'books'> {
  const bibles = CATALOGUE_BIBLES.flatMap((bible): LibraryBible[] => {
    const rightsStatus = readAdmittedStatus(sources, bible.sourceId, kind);
    return rightsStatus === null ? [] : [{ ...bible, rightsStatus }];
  });
  const books = bibles.length > 0 ? readSourceBooks(join(privateDirectory, 'bibles')) : [];
  if (books === null) console.log('Bibles absentes de content/private/bibles : bibliothèque sans Bible.');
  if (books === null || books.length === 0) return { bibles: [], books: [] };
  return { bibles, books: assignSections(orderLikeVulgate(books)) };
}

function readDocuments(sources: readonly TextSource[], kind: Kind): LibraryContent['documents'] {
  if (readAdmittedStatus(sources, ROSARY_SOURCE_ID, kind) === null) return {};
  const rosarySources = readRosarySources(join(privateDirectory, 'chapelets'));
  if (rosarySources === null) {
    console.log('Documents absents de content/private/chapelets : bibliothèque sans méditations.');
    return {};
  }
  const rosary = composeRosary(rosarySources);
  const { simplifiedWords, instructions, differences } = checkRosary(rosarySources, rosary);
  console.log(`Chapelet : ${simplifiedWords} mots et signes des formes simplifiées retrouvés, dans l'ordre.`);
  const removed = [...instructions].map(([instruction, count]) => `${instruction} (${count})`);
  console.log(`  consignes ôtées : ${removed.join(' ; ')}.`);
  for (const difference of differences) console.log(`  différence : ${difference}`);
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

runOrExit(() => {
  const kind = readScopeArgument(process.argv.slice(2), USAGE);
  const { privateLibrary, publicLibrary, sourcesDirectory } = DEFAULT_CONTENT_PATHS;
  const path = kind === 'private' ? privateLibrary : publicLibrary;
  const sources = loadTextSources(sourcesDirectory);
  const content = { kind, ...readBibles(sources, kind), documents: readDocuments(sources, kind) };
  writeLibrary(path, content, (database) => {
    for (const counts of checkLibrary(database, content)) console.log(describeCounts(counts));
  });
  const digest = createHash('sha256').update(readFileSync(path)).digest('hex');
  console.log(
    `Bibliothèque écrite : ${describeRepositoryPath(path)}, ${statSync(path).size} octets, sha256:${digest}.`,
  );
});
