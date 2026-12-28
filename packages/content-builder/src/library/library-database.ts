/** Écriture de la bibliothèque : fichier provisoire, une transaction, VACUUM, puis renommage. */
import { mkdirSync, renameSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { LIBRARY_DATABASE_SCHEMA, LIBRARY_DATABASE_SCHEMA_VERSION } from '@vigilia/content-schema';
import { listVerses, type SourceBook } from './bible-sources.ts';
import type { CatalogueBible } from './library-catalogue.ts';

/** Bible retenue, avec les droits de sa fiche. */
export type LibraryBible = CatalogueBible & { readonly rightsStatus: string };

/** Livre retenu, avec sa partie de la Bible. */
export type LibraryBook = SourceBook & { readonly section: string };

/** Tout ce qui entre dans la bibliothèque. */
export type LibraryContent = {
  readonly kind: 'public' | 'private';
  readonly bibles: readonly LibraryBible[];
  readonly books: readonly LibraryBook[];
  /** Contenu JSON par nom de document. */
  readonly documents: Readonly<Record<string, string>>;
};

/** Ligne de la table `bibles`, sans sa place. */
export type BibleRow = Omit<LibraryBible, 'sourceKey'>;

export function insertBibles(database: DatabaseSync, bibles: readonly BibleRow[]): void {
  const insert = database.prepare('INSERT INTO bibles VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  bibles.forEach((bible, index) => {
    const { id, name, detail, language, psalmNumbering, credit, sourceId, rightsStatus } = bible;
    insert.run(id, index + 1, name, detail, language, psalmNumbering, credit, sourceId, rightsStatus);
  });
}

function insertBooks(database: DatabaseSync, { bibles, books }: LibraryContent): void {
  const insertBook = database.prepare('INSERT INTO books VALUES (?, ?, ?, ?, ?, ?)');
  books.forEach(({ id, name, latinName, section, chapterCounts }, index) => {
    insertBook.run(id, index + 1, name, latinName, section, chapterCounts.v);
  });
  const insertVerse = database.prepare('INSERT INTO verses VALUES (?, ?, ?, ?, ?, ?)');
  for (const bible of bibles) {
    for (const book of books) {
      for (const { chapter, verse, text, endsParagraph } of listVerses(book, bible)) {
        insertVerse.run(bible.id, book.id, chapter, verse, text, endsParagraph ? 1 : 0);
      }
    }
  }
}

export function insertDocuments(
  database: DatabaseSync,
  documents: Iterable<readonly [string, string]>,
): void {
  const insertDocument = database.prepare('INSERT INTO documents VALUES (?, ?)');
  for (const [name, json] of documents) insertDocument.run(name, json);
}

/** Écrit la bibliothèque de `content/private/bibles` et `content/private/chapelets` ; voir `writeLibraryFile`. */
export function writeLibrary(
  path: string,
  content: LibraryContent,
  check: (database: DatabaseSync) => void,
): void {
  const fill = (database: DatabaseSync) => {
    insertBibles(database, content.bibles);
    insertBooks(database, content);
    insertDocuments(database, Object.entries(content.documents));
  };
  writeLibraryFile(path, content.kind, fill, check);
}

/**
 * Écrit une bibliothèque. Ni date ni chemin dans la base : mêmes sources, mêmes octets.
 * @param path Fichier à écrire ou à remplacer.
 * @param fill Met les textes dans les tables vides.
 * @param check Contrôle de la base finie ; s'il lève une erreur, l'ancien fichier reste en place.
 */
export function writeLibraryFile(
  path: string,
  kind: LibraryContent['kind'],
  fill: (database: DatabaseSync) => void,
  check: (database: DatabaseSync) => void,
): void {
  const temporaryPath = `${path}.tmp`;
  mkdirSync(dirname(path), { recursive: true });
  rmSync(temporaryPath, { force: true });
  const database = new DatabaseSync(temporaryPath);
  try {
    // Fichier provisoire : sans journal, un arrêt laisse seulement un fichier à jeter.
    database.exec('PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF; BEGIN');
    database.exec(LIBRARY_DATABASE_SCHEMA);
    database.prepare('INSERT INTO metadata VALUES (?, ?)').run('kind', kind);
    fill(database);
    database.exec(`PRAGMA user_version = ${LIBRARY_DATABASE_SCHEMA_VERSION}; COMMIT; VACUUM`);
    check(database);
  } catch (error) {
    database.close();
    rmSync(temporaryPath, { force: true });
    throw error;
  }
  database.close();
  renameSync(temporaryPath, path);
}
