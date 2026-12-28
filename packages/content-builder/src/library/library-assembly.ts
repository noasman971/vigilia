/**
 * Assemblage de la bibliothèque de l'app : les textes du dépôt (content/bibliotheque), puis ceux qui n'y vont pas
 * (content/private/bibliotheque). La fiche de chaque source décide : changer son statut suffit à la retirer.
 * Ne télécharge rien, ne change aucun mot.
 */
import type { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { isAdmittedRightsStatus, type TextSource } from '@vigilia/content-schema';
import type { ContentPaths } from '../paths.ts';
import { loadTextSources } from '../text-sources.ts';
import { insertBibles, insertDocuments, writeLibraryFile, type BibleRow } from './library-database.ts';
import {
  assertKnownFolders,
  readBibleBooks,
  readLibraryFiles,
  type FileBible,
  type LibraryFile,
} from './library-files.ts';
import { LIBRARY_SOURCES, type LibrarySource } from './library-sources.ts';
import { claimDocument, SOURCES_DOCUMENT, type StoredSource } from './stored-sources.ts';

export type LibraryAssembly = {
  /** Lus : les fiches et les deux dossiers de textes. Écrit : `publicLibrary`. */
  readonly paths: ContentPaths;
  /** Reçoit chaque ligne du compte rendu. */
  readonly report: (line: string) => void;
  /** Le vrai catalogue par défaut ; un autre dans les tests. */
  readonly catalogue?: readonly LibrarySource[];
};

type EnteredSource = {
  readonly source: LibrarySource;
  readonly sheet: TextSource;
  readonly files: readonly LibraryFile[];
};

/** Sources qui entrent, avec leurs textes ; le compte rendu dit celles qui sont retirées et celles qui manquent. */
function readEnteredSources({
  paths,
  report,
  catalogue = LIBRARY_SOURCES,
}: LibraryAssembly): EnteredSource[] {
  const sheets = loadTextSources(paths.sourcesDirectory);
  assertKnownFolders(paths.libraryTexts, 'repository', catalogue);
  assertKnownFolders(paths.privateLibraryTexts, 'private', catalogue);
  const entered: EnteredSource[] = [];
  for (const source of catalogue) {
    const sheet = sheets.find(({ id }) => id === source.id);
    if (sheet === undefined) throw new Error(`Fiche absente : content/sources/${source.id}.json.`);
    if (!isAdmittedRightsStatus(sheet.rightsStatus)) {
      report(`${source.id} : statut « ${sheet.rightsStatus} », retirée de l’app.`);
      continue;
    }
    if (entered.some((other) => other.source.id === source.standsInFor)) continue;
    const root = source.place === 'repository' ? paths.libraryTexts : paths.privateLibraryTexts;
    const files = readLibraryFiles(join(root, source.id));
    if (files === null) report(`Il manque ${source.brings} (${source.id}) : pas de textes sur ce poste.`);
    else entered.push({ source, sheet, files });
  }
  return entered;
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
  for (const { source, files } of entered) {
    const claimed = new Set<string>();
    claims.set(source.id, claimed);
    for (const { documents = {}, parts = {} } of files) {
      for (const [name, content] of Object.entries(documents)) {
        if (whole.has(name) || shared.has(name)) throw new Error(`Document donné deux fois : ${name}.`);
        whole.set(name, content);
        claimed.add(claimDocument(name));
      }
      for (const [name, part] of Object.entries(parts)) {
        if (whole.has(name)) throw new Error(`Document donné deux fois : ${name}.`);
        shared.set(name, joinParts(shared.get(name) ?? {}, part, name));
        claimed.add(claimDocument(name));
      }
    }
  }
  return { documents: [...whole, ...shared], claims };
}

function collectBibles(entered: readonly EnteredSource[]): BibleRow[] {
  const bibles = entered.flatMap(({ source, sheet, files }) =>
    files.flatMap(({ bible }): (FileBible & BibleRow)[] =>
      bible === undefined ? [] : [{ ...bible, sourceId: source.id, rightsStatus: sheet.rightsStatus }],
    ),
  );
  return bibles.sort((one, other) => one.position - other.position);
}

const PARAGRAPH_END = / ¶$/u;

/** Met les livres et les versets dans leurs tables. Sans aucune Bible : aucun livre. */
function insertVerses(
  database: DatabaseSync,
  entered: readonly EnteredSource[],
  bibles: readonly BibleRow[],
): ReadonlyMap<string, number> {
  const counts = new Map(bibles.map(({ id }) => [id, 0]));
  if (bibles.length === 0) return counts;
  const books = readBibleBooks();
  const insertBook = database.prepare('INSERT INTO books VALUES (?, ?, ?, ?, ?, ?)');
  books.forEach(({ id, name, latinName, section, chapterCount }, index) =>
    insertBook.run(id, index + 1, name, latinName, section, chapterCount),
  );
  const insertVerse = database.prepare('INSERT INTO verses VALUES (?, ?, ?, ?, ?, ?)');
  for (const { source, files } of entered) {
    for (const { verses } of files) {
      if (verses === undefined) continue;
      const { bible, book, chapters } = verses;
      const isOwn = bibles.some(({ id, sourceId }) => id === bible && sourceId === source.id);
      if (!isOwn || !books.some(({ id }) => id === book)) {
        throw new Error(`${source.id} : livre « ${book} » de la Bible « ${bible} » inconnu.`);
      }
      for (const [chapter, texts] of Object.entries(chapters)) {
        for (const [verse, text] of Object.entries(texts)) {
          const isEnd = PARAGRAPH_END.test(text);
          insertVerse.run(
            bible,
            book,
            Number(chapter),
            Number(verse),
            text.replace(PARAGRAPH_END, ''),
            isEnd ? 1 : 0,
          );
          counts.set(bible, (counts.get(bible) ?? 0) + 1);
        }
      }
    }
  }
  return counts;
}

/** Ce que l'app dit de chaque source dans « Sources et licences ». */
const describeSources = (
  entered: readonly EnteredSource[],
  claims: ReadonlyMap<string, ReadonlySet<string>>,
): StoredSource[] =>
  entered.map(({ source, sheet: { id, name, authors, edition, url, license, rightsStatus } }) => ({
    ...{ id, name, authors, edition, url, license, rightsStatus },
    inRepository: source.place === 'repository',
    documents: [...(claims.get(id) ?? [])].sort(),
  }));

/**
 * Assemble la bibliothèque de l'app dans content/build/bibliotheque.sqlite.
 * @returns Le chemin du fichier écrit.
 * @throws Fiche absente ou fautive, dossier inconnu, fichier d'une autre forme, texte donné deux fois : l'ancienne
 *   bibliothèque reste en place.
 */
export function assembleLibrary(assembly: LibraryAssembly): string {
  const { paths, report } = assembly;
  const entered = readEnteredSources(assembly);
  const bibles = collectBibles(entered);
  const { documents, claims } = collectDocuments(entered);
  let verseCounts: ReadonlyMap<string, number> = new Map();
  const fill = (database: DatabaseSync) => {
    insertBibles(database, bibles);
    verseCounts = insertVerses(database, entered, bibles);
    insertDocuments(
      database,
      [...documents, [SOURCES_DOCUMENT, describeSources(entered, claims)] as const].map(
        ([name, content]) => [name, JSON.stringify(content)] as const,
      ),
    );
  };
  writeLibraryFile(paths.publicLibrary, 'public', fill, () => {
    for (const [bible, count] of verseCounts) {
      if (count === 0) throw new Error(`Bible « ${bible} » sans aucun verset.`);
      report(`${bible} : ${count} versets.`);
    }
  });
  report(`${entered.length} sources, ${documents.length} documents.`);
  return paths.publicLibrary;
}
