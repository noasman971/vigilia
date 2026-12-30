/**
 * Assemblage de la bibliothèque : les textes, un dossier par source, dans content/bibliotheque (ceux que le dépôt admet) ou
 * content/private/bibliotheque (les autres), et leurs fiches.
 *
 * - « public » : les sources au statut publiable, et rien d'autre. C'est la seule qui se diffuse.
 * - « private » : toutes, et les textes donnés par le propriétaire (owner-texts.ts). Pour un essai sur son téléphone.
 *
 * Ne télécharge rien. Ne change aucun mot ; des annuaires d'églises seuls, ôte les adresses électroniques (church-emails.ts).
 */
import type { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { isPublishableRightsStatus, type TextSource } from '@vigilia/content-schema';
import type { ContentPaths } from '../paths.ts';
import { loadTextSources } from '../text-sources.ts';
import { removeChurchEmails } from './church-emails.ts';
import { checkDocumentShapes } from './document-shapes.ts';
import {
  insertBibles,
  insertBooks,
  insertDocuments,
  insertVerses,
  writeLibraryFile,
  type BibleRow,
  type LibraryKind,
} from './library-database.ts';
import {
  assertKnownFolders,
  findSourceFolder,
  readBibleBooks,
  readLibraryFiles,
  type FileBible,
  type FileVerses,
  type LibraryFile,
} from './library-files.ts';
import { LIBRARY_SOURCES, type LibrarySource } from './library-sources.ts';
import { checkStoredMeditations } from './meditation-check.ts';
import { readOwnerTexts, type OwnerTexts } from './owner-texts.ts';
import { claimDocument, describeSource, SOURCES_DOCUMENT } from './stored-sources.ts';

export type LibraryAssembly = {
  /** Lus : les fiches, content/bibliotheque et content/private. Écrit : `publicLibrary` ou `privateLibrary`. */
  readonly paths: ContentPaths;
  readonly kind: LibraryKind;
  /** Reçoit chaque ligne du compte rendu. */
  readonly report: (line: string) => void;
  /** Le vrai catalogue par défaut ; un autre dans les tests. */
  readonly catalogue?: readonly LibrarySource[];
};

/** Source qui entre, avec sa fiche et ses textes. */
type EnteredSource = {
  readonly id: string;
  readonly sheet: TextSource;
  readonly files: readonly LibraryFile[];
  /** Mention à joindre à un verset partagé, si la Bible n'en porte pas. */
  readonly credit: string;
};

type FolderReading = {
  readonly entered: readonly EnteredSource[];
  /** Sources admises, sans textes sur ce poste. */
  readonly missing: readonly LibrarySource[];
};

const describeMissingSheet = (id: string) => `Fiche absente : content/sources/${id}.json.`;

/**
 * Lit les dossiers du catalogue. La fiche d'abord : dans la bibliothèque publique, les textes d'une source non publiable
 * ne sont pas même ouverts.
 */
function readFolders(
  { paths, kind, report, catalogue = LIBRARY_SOURCES }: LibraryAssembly,
  sheets: readonly TextSource[],
): FolderReading {
  assertKnownFolders(paths, catalogue);
  const entered: EnteredSource[] = [];
  const missing: LibrarySource[] = [];
  for (const source of catalogue) {
    const { id, credit = '', standsInFor } = source;
    const directory = findSourceFolder(paths, id);
    const sheet = sheets.find((candidate) => candidate.id === id);
    if (sheet === undefined) {
      // Sans fiche, ses textes restent dehors ; ni fiche ni textes : cette source n'est pas encore là.
      if (existsSync(directory)) report(`${describeMissingSheet(id)} Ses textes restent dehors.`);
      else missing.push(source);
      continue;
    }
    if (kind === 'public' && !isPublishableRightsStatus(sheet.rightsStatus)) {
      report(`${id} : statut « ${sheet.rightsStatus} », hors de la bibliothèque publique.`);
      continue;
    }
    if (entered.some((other) => other.id === standsInFor)) continue;
    const files = readLibraryFiles(directory);
    if (files === null) missing.push(source);
    else entered.push({ id, sheet, files, credit });
  }
  return { entered, missing };
}

/** Ajoute les textes du propriétaire à leur source, ou à la suite. */
function addOwnerTexts(
  entered: readonly EnteredSource[],
  { files }: OwnerTexts,
  sheets: readonly TextSource[],
  catalogue: readonly LibrarySource[],
): EnteredSource[] {
  const completed = entered.map((source): EnteredSource => ({
    ...source,
    files: [...source.files, ...(files.get(source.id) ?? [])],
  }));
  for (const [id, ownFiles] of files) {
    if (entered.some((source) => source.id === id)) continue;
    const sheet = sheets.find((candidate) => candidate.id === id);
    if (sheet === undefined) throw new Error(describeMissingSheet(id));
    const credit = catalogue.find((source) => source.id === id)?.credit ?? '';
    completed.push({ id, sheet, files: ownFiles, credit });
  }
  return completed;
}

type Part = Record<string, unknown>;
const isPart = (value: unknown): value is Part =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Réunit deux parts d'un document. @throws La même clé dans les deux : on ne saurait laquelle garder. */
function joinParts(first: Part, second: Part, place: string): Part {
  const joined: Part = { ...first };
  for (const [key, value] of Object.entries(second)) {
    const known = joined[key];
    if (known === undefined) joined[key] = value;
    else if (isPart(known) && isPart(value)) joined[key] = joinParts(known, value, `${place}, ${key}`);
    else throw new Error(`Donné deux fois : ${place}, ${key}.`);
  }
  return joined;
}

/** Documents de toutes les sources, et les noms que chacune a donnés. */
function collectDocuments(entered: readonly EnteredSource[]) {
  const whole = new Map<string, unknown>();
  const shared = new Map<string, Part>();
  const claims = new Map<string, Set<string>>();
  for (const { id, files } of entered) {
    const claimed = new Set<string>();
    claims.set(id, claimed);
    for (const { documents = {}, parts = {} } of files) {
      for (const [name, content] of Object.entries(documents)) {
        if (whole.has(name) || shared.has(name)) throw new Error(`Document donné deux fois : ${name}.`);
        whole.set(name, removeChurchEmails(name, content));
        claimed.add(claimDocument(name));
      }
      for (const [name, part] of Object.entries(parts)) {
        if (whole.has(name)) throw new Error(`Document donné deux fois : ${name}.`);
        shared.set(name, joinParts(shared.get(name) ?? {}, removeChurchEmails(name, part), name));
        claimed.add(claimDocument(name));
      }
    }
  }
  return { documents: [...whole, ...shared], claims };
}

/** Bibles de toutes les sources, dans l'ordre du choix. */
function collectBibles(entered: readonly EnteredSource[]): BibleRow[] {
  const bibles = entered.flatMap(({ id: sourceId, sheet: { rightsStatus }, files, credit }) =>
    files.flatMap(({ bible }): (FileBible & BibleRow)[] =>
      bible === undefined ? [] : [{ ...bible, credit: bible.credit || credit, sourceId, rightsStatus }],
    ),
  );
  return bibles.sort((one, other) => one.position - other.position);
}

/** Livres de chaque source. @throws Un livre que l'app ne connaît pas, ou d'une Bible que la source ne donne pas. */
function* listBooks(
  entered: readonly EnteredSource[],
  bibles: readonly BibleRow[],
  knownBooks: ReadonlySet<string>,
): Generator<FileVerses> {
  for (const { id: sourceId, files } of entered) {
    for (const { verses } of files) {
      if (verses === undefined) continue;
      const { bible, book } = verses;
      const isOwn = bibles.some((row) => row.id === bible && row.sourceId === sourceId);
      if (!isOwn || !knownBooks.has(book)) {
        throw new Error(`${sourceId} : livre « ${book} » de la Bible « ${bible} » inconnu.`);
      }
      yield verses;
    }
  }
}

function describeTotals(kind: LibraryKind, entered: readonly EnteredSource[], documentCount: number): string {
  const totals = `${entered.length} sources, ${documentCount} documents.`;
  if (kind === 'public') return totals;
  const closed = entered.filter(({ sheet }) => !isPublishableRightsStatus(sheet.rightsStatus));
  return `${totals} ${closed.length} sources sans droit de publication : ne pas diffuser cette bibliothèque.`;
}

/** Sources de cette bibliothèque, et de quoi relire les textes du propriétaire. */
function readSources(assembly: LibraryAssembly) {
  const { paths, kind, report, catalogue = LIBRARY_SOURCES } = assembly;
  const sheets = loadTextSources(paths.sourcesDirectory);
  const { entered: folders, missing } = readFolders(assembly, sheets);
  if (kind === 'public') return { entered: folders, missing, check: () => undefined };
  const owner = readOwnerTexts({
    directory: join(paths.repositoryRoot, 'content', 'private'),
    givenBibles: new Set(collectBibles(folders).map(({ id }) => id)),
    report,
  });
  const entered = addOwnerTexts(folders, owner, sheets, catalogue);
  return { entered, missing, check: owner.check };
}

/**
 * Assemble une bibliothèque. Sans textes, elle est valide et vide ; dans un clone, elle a ceux du dépôt.
 * @returns Le chemin du fichier écrit.
 * @throws Fiche fautive, fiche absente d'une Bible du propriétaire, dossier inconnu ou non admis dans le dépôt, source dans les
 *   deux dossiers, fichier ou document d'une autre forme, texte donné deux fois, base différente de ses sources, citation que les
 *   livres n'ont pas (meditation-check.ts) : l'ancienne bibliothèque reste en place.
 */
export function assembleLibrary(assembly: LibraryAssembly): string {
  const { paths, kind, report } = assembly;
  const { entered, missing, check } = readSources(assembly);
  for (const { id, brings } of missing) {
    if (entered.some((source) => source.id === id)) continue;
    report(`Il manque ${brings} (${id}) : pas de textes sur ce poste.`);
  }
  const bibles = collectBibles(entered);
  const { documents, claims } = collectDocuments(entered);
  checkDocumentShapes(documents);
  const sources = entered.map(({ id, sheet }) => describeSource(sheet, claims.get(id)));
  const path = kind === 'private' ? paths.privateLibrary : paths.publicLibrary;
  let verseCounts: ReadonlyMap<string, number> = new Map();
  const fill = (database: DatabaseSync) => {
    const books = bibles.length === 0 ? [] : readBibleBooks();
    insertBibles(database, bibles);
    insertBooks(database, books);
    verseCounts = insertVerses(database, listBooks(entered, bibles, new Set(books.map(({ id }) => id))));
    insertDocuments(database, [...documents, [SOURCES_DOCUMENT, sources]]);
  };
  const checkAll = (database: DatabaseSync) => {
    for (const { id } of bibles) {
      const count = verseCounts.get(id) ?? 0;
      if (count === 0) throw new Error(`Bible « ${id} » sans aucun verset.`);
      report(`${id} : ${count} versets.`);
    }
    check(database);
    checkStoredMeditations(database);
  };
  writeLibraryFile({ path, kind, fill, check: checkAll });
  report(describeTotals(kind, entered, documents.length));
  return path;
}
