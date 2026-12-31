/**
 * Assemblage de la bibliothèque : les textes, un dossier par source, dans content/bibliotheque (ceux que le dépôt admet) ou
 * content/private/bibliotheque (les autres), et leurs fiches.
 *
 * - « public » : les sources au statut publiable, et rien d'autre. C'est la seule qui se diffuse.
 * - « private » : toutes, et les textes donnés par le propriétaire (owner-texts.ts). Pour un essai sur son téléphone.
 *
 * Deux bases, au même schéma : les livres à lire (`isBook`) ont la leur. En ajouter un ne réinstalle pas les Bibles.
 *
 * La base des livres reçoit aussi les tables de renvois et les paroles des Pères (`links/…`, src/links) : des adresses, calculées ici.
 *
 * Ne télécharge rien. Ne change aucun mot ; des annuaires d'églises seuls, ôte les adresses électroniques (church-emails.ts).
 */
import type { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { isPublishableRightsStatus, type TextSource } from '@vigilia/content-schema';
import type { ContentPaths } from '../paths.ts';
import { createBibleIndex } from '../links/bible-index.ts';
import { buildLinks, describeReferences } from '../links/build-links.ts';
import {
  DAILY_QUOTES_DOCUMENT,
  describeQuotes,
  placeDailyQuotes,
  readDailyQuotes,
  type DailyQuotes,
} from '../links/daily-quotes.ts';
import { listMassReadings } from '../links/mass-readings.ts';
import { loadTextSources } from '../text-sources.ts';
import { removeChurchEmails } from './church-emails.ts';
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
import { readOwnerTexts, type OwnerTexts } from './owner-texts.ts';
import { claimDocument, describeSource, SOURCES_DOCUMENT } from './stored-sources.ts';

export type LibraryAssembly = {
  /** Lus : les fiches, content/bibliotheque et content/private. Écrit : `publicLibrary` et `publicBooks`, ou les privées. */
  readonly paths: ContentPaths;
  readonly kind: LibraryKind;
  /** Reçoit chaque ligne du compte rendu. */
  readonly report: (line: string) => void;
  /** Le vrai catalogue par défaut ; un autre dans les tests. */
  readonly catalogue?: readonly LibrarySource[];
  /** Paroles des Pères : la vraie liste par défaut ; une autre dans les tests. */
  readonly quotes?: DailyQuotes;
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

function describeTotals(
  name: string,
  kind: LibraryKind,
  entered: readonly EnteredSource[],
  documentCount: number,
): string {
  const totals = `${name} : ${entered.length} sources, ${documentCount} documents.`;
  if (kind === 'public') return totals;
  const closed = entered.filter(({ sheet }) => !isPublishableRightsStatus(sheet.rightsStatus));
  return `${totals} ${closed.length} sources sans droit de publication : ne pas diffuser cette base.`;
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

/** Base à écrire : la bibliothèque, ou celle des livres à lire. */
type BasePlan = {
  /** « Bibliothèque », pour le compte rendu. */
  readonly name: string;
  readonly path: string;
  readonly pageSize: number;
  readonly entered: readonly EnteredSource[];
  /** Tables calculées, en plus des textes. */
  readonly computed: readonly (readonly [name: string, content: object])[];
  /** Dernier contrôle, une fois la base écrite. */
  readonly check: (database: DatabaseSync) => void;
};

/** Taille ordinaire de SQLite : les Bibles se lisent par chapitres entiers, et se cherchent. */
const LIBRARY_PAGE_SIZE = 4096;
/** Un chapitre d'un livre se lit seul : 1,1 octet par octet de texte, contre 1,6 dans une page ordinaire (docs/livres.md). */
const BOOKS_PAGE_SIZE = 512;

/** « books » et « book/… » : ce que l'app cherche dans la base des livres, et là seulement. */
const isBookDocument = (name: string): boolean => /^books?(?:\/|$)/u.test(name);

/** @throws Un livre donné par une source qui n'en est pas un, un autre texte donné par un livre : l'app ne le trouverait pas. */
function assertRightBase({ id, files }: EnteredSource, isBook: boolean): void {
  for (const { bible, verses, documents = {}, parts = {} } of files) {
    if (isBook && (bible ?? verses) !== undefined) {
      throw new Error(`${id} : une Bible n'entre pas dans la base des livres.`);
    }
    const lost = [...Object.keys(documents), ...Object.keys(parts)].find(
      (name) => isBookDocument(name) !== isBook,
    );
    if (lost === undefined) continue;
    const place = isBook ? 'n’entre pas dans la base des livres' : 'n’entre que dans la base des livres';
    throw new Error(`${id} : « ${lost} » ${place} (\`isBook\`, library-sources.ts).`);
  }
}

/** Écrit une base, et le dit. */
function writeBase(
  { kind, report }: LibraryAssembly,
  { name, path, pageSize, entered, computed, check }: BasePlan,
): void {
  const bibles = collectBibles(entered);
  const { documents, claims } = collectDocuments(entered);
  const sources = entered.map(({ id, sheet }) => describeSource(sheet, claims.get(id)));
  let verseCounts: ReadonlyMap<string, number> = new Map();
  const fill = (database: DatabaseSync) => {
    const books = bibles.length === 0 ? [] : readBibleBooks();
    insertBibles(database, bibles);
    insertBooks(database, books);
    verseCounts = insertVerses(database, listBooks(entered, bibles, new Set(books.map(({ id }) => id))));
    insertDocuments(database, [...documents, ...computed, [SOURCES_DOCUMENT, sources]]);
  };
  const checkAll = (database: DatabaseSync) => {
    for (const { id } of bibles) {
      const count = verseCounts.get(id) ?? 0;
      if (count === 0) throw new Error(`Bible « ${id} » sans aucun verset.`);
      report(`${id} : ${count} versets.`);
    }
    check(database);
  };
  writeLibraryFile({ path, kind, pageSize, fill, check: checkAll });
  report(describeTotals(name, kind, entered, documents.length));
}

/** Tables de renvois entre la Bible, la messe, les livres et la Chaîne d'or, et leur compte rendu. */
function computeLinks(
  { paths, report }: LibraryAssembly,
  library: readonly EnteredSource[],
  books: readonly EnteredSource[],
): BasePlan['computed'] {
  const hasContent = existsSync(paths.publicDatabase);
  if (!hasContent) report('Il manque la base de contenu (npm run contenu) : pas de renvois vers la messe.');
  const { documents, counts, catena } = buildLinks({
    books: new Map(collectDocuments(books).documents),
    library: new Map(collectDocuments(library).documents),
    bible: createBibleIndex(library.flatMap(({ files }) => files)),
    mass: hasContent ? listMassReadings(paths.publicDatabase) : new Map(),
  });
  for (const line of counts.map(describeReferences)) if (line !== null) report(line);
  report(`Renvois : ${documents.length} tables ; ${catena} extraits de la Chaîne d'or reliés à leur œuvre.`);
  return documents;
}

/** Une parole d'un Père par jour, à son adresse ; aucune table si aucun de ces livres n'est là. */
function computeQuotes(
  { report, quotes = readDailyQuotes() }: LibraryAssembly,
  books: readonly EnteredSource[],
): BasePlan['computed'] {
  const placed = placeDailyQuotes(quotes, new Map(collectDocuments(books).documents));
  report(describeQuotes(placed));
  return Object.keys(placed.document).length === 0 ? [] : [[DAILY_QUOTES_DOCUMENT, placed.document]];
}

/** Chemins des deux bases écrites. */
export type AssembledLibrary = { readonly library: string; readonly books: string };

/**
 * Assemble la bibliothèque et la base des livres. Sans textes, elles sont valides et vides ; dans un clone, elles ont ceux du
 * dépôt.
 * @throws Fiche fautive, fiche absente d'une Bible du propriétaire, dossier inconnu ou non admis dans le dépôt, source dans les
 *   deux dossiers, fichier d'une autre forme, texte donné deux fois ou dans la mauvaise base, base différente de ses sources :
 *   l'ancienne reste en place.
 */
export function assembleLibrary(assembly: LibraryAssembly): AssembledLibrary {
  const { paths, kind, report, catalogue = LIBRARY_SOURCES } = assembly;
  const { entered, missing, check } = readSources(assembly);
  for (const { id, brings } of missing) {
    if (entered.some((source) => source.id === id)) continue;
    report(`Il manque ${brings} (${id}) : pas de textes sur ce poste.`);
  }
  const bookIds = new Set(catalogue.filter(({ isBook }) => isBook).map(({ id }) => id));
  for (const source of entered) assertRightBase(source, bookIds.has(source.id));
  const libraryTexts = entered.filter(({ id }) => !bookIds.has(id));
  const bookTexts = entered.filter(({ id }) => bookIds.has(id));
  const isPrivate = kind === 'private';
  const library: BasePlan = {
    ...{ name: 'Bibliothèque', path: isPrivate ? paths.privateLibrary : paths.publicLibrary },
    ...{ pageSize: LIBRARY_PAGE_SIZE, entered: libraryTexts, computed: [], check },
  };
  const books: BasePlan = {
    ...{ name: 'Livres', path: isPrivate ? paths.privateBooks : paths.publicBooks },
    ...{
      pageSize: BOOKS_PAGE_SIZE,
      entered: bookTexts,
      computed: [...computeLinks(assembly, libraryTexts, bookTexts), ...computeQuotes(assembly, bookTexts)],
      check: () => undefined,
    },
  };
  writeBase(assembly, library);
  writeBase(assembly, books);
  return { library: library.path, books: books.path };
}
