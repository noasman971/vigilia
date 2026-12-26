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

function insertBibles(database: DatabaseSync, bibles: readonly LibraryBible[]): void {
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

function fillLibrary(database: DatabaseSync, content: LibraryContent): void {
  // Fichier provisoire : sans journal, un arrêt laisse seulement un fichier à jeter.
  database.exec('PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF; BEGIN');
  database.exec(LIBRARY_DATABASE_SCHEMA);
  database.prepare('INSERT INTO metadata VALUES (?, ?)').run('kind', content.kind);
  insertBibles(database, content.bibles);
  insertBooks(database, content);
  const insertDocument = database.prepare('INSERT INTO documents VALUES (?, ?)');
  for (const [name, json] of Object.entries(content.documents)) insertDocument.run(name, json);
  database.exec(`PRAGMA user_version = ${LIBRARY_DATABASE_SCHEMA_VERSION}; COMMIT; VACUUM`);
}

/**
 * Écrit la bibliothèque. Ni date ni chemin dans la base : mêmes sources, mêmes octets.
 * @param path Fichier à écrire ou à remplacer.
 * @param check Contrôle de la base finie ; s'il lève une erreur, l'ancien fichier reste en place.
 */
export function writeLibrary(
  path: string,
  content: LibraryContent,
  check: (database: DatabaseSync) => void,
): void {
  const temporaryPath = `${path}.tmp`;
  mkdirSync(dirname(path), { recursive: true });
  rmSync(temporaryPath, { force: true });
  const database = new DatabaseSync(temporaryPath);
  try {
    fillLibrary(database, content);
    check(database);
  } catch (error) {
    database.close();
    rmSync(temporaryPath, { force: true });
    throw error;
  }
  database.close();
  renameSync(temporaryPath, path);
}
