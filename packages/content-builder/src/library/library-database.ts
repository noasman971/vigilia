/** Écriture de la bibliothèque : fichier provisoire, une transaction, VACUUM, puis renommage. */
import { mkdirSync, renameSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { LIBRARY_DATABASE_SCHEMA, LIBRARY_DATABASE_SCHEMA_VERSION } from '@vigilia/content-schema';
import { PARAGRAPH_MARK } from './bible-sources.ts';
import type { BibleBook, FileBible, FileVerses } from './library-files.ts';

/** « public » : textes au statut publiable. « private » : tout, pour un essai, à ne pas diffuser. */
export type LibraryKind = 'public' | 'private';

/** Ligne de la table `bibles` ; l'ordre de la liste fait son rang. */
export type BibleRow = Omit<FileBible, 'position'> & {
  /** Fiche de content/sources, et son statut. */
  readonly sourceId: string;
  readonly rightsStatus: string;
};

export function insertBibles(database: DatabaseSync, bibles: readonly BibleRow[]): void {
  const insert = database.prepare('INSERT INTO bibles VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  bibles.forEach((bible, index) => {
    const { id, name, detail, language, psalmNumbering, credit, sourceId, rightsStatus } = bible;
    insert.run(id, index + 1, name, detail, language, psalmNumbering, credit, sourceId, rightsStatus);
  });
}

export function insertBooks(database: DatabaseSync, books: readonly BibleBook[]): void {
  const insert = database.prepare('INSERT INTO books VALUES (?, ?, ?, ?, ?, ?)');
  books.forEach(({ id, name, latinName, section, chapterCount }, index) =>
    insert.run(id, index + 1, name, latinName, section, chapterCount),
  );
}

const PARAGRAPH_END = ` ${PARAGRAPH_MARK}`;

/**
 * Met des livres dans la table `verses` ; le signe d'alinéa va dans sa colonne.
 * @returns Le nombre de versets de chaque Bible.
 */
export function insertVerses(
  database: DatabaseSync,
  books: Iterable<FileVerses>,
): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  const insert = database.prepare('INSERT INTO verses VALUES (?, ?, ?, ?, ?, ?)');
  for (const { bible, book, chapters } of books) {
    for (const [chapter, texts] of Object.entries(chapters)) {
      for (const [verse, text] of Object.entries(texts)) {
        const isEnd = text.endsWith(PARAGRAPH_END);
        const words = isEnd ? text.slice(0, -PARAGRAPH_END.length) : text;
        insert.run(bible, book, Number(chapter), Number(verse), words, isEnd ? 1 : 0);
        counts.set(bible, (counts.get(bible) ?? 0) + 1);
      }
    }
  }
  return counts;
}

export function insertDocuments(
  database: DatabaseSync,
  documents: Iterable<readonly [name: string, content: unknown]>,
): void {
  const insert = database.prepare('INSERT INTO documents VALUES (?, ?)');
  for (const [name, content] of documents) insert.run(name, JSON.stringify(content));
}

/** Bibliothèque à écrire. */
export type LibraryFileRequest = {
  /** Fichier à écrire ou à remplacer. */
  readonly path: string;
  readonly kind: LibraryKind;
  /** Octets d'une page, puissance de deux à partir de 512. Petite, elle perd moins de place au bout d'un texte, et se lit moins vite. */
  readonly pageSize: number;
  /** Met les textes dans les tables vides. */
  readonly fill: (database: DatabaseSync) => void;
  /** Contrôle la base finie ; s'il lève une erreur, l'ancien fichier reste en place. */
  readonly check: (database: DatabaseSync) => void;
};

/** Écrit une bibliothèque. Ni date ni chemin dans la base : mêmes sources, mêmes octets. */
export function writeLibraryFile({ path, kind, pageSize, fill, check }: LibraryFileRequest): void {
  const temporaryPath = `${path}.tmp`;
  mkdirSync(dirname(path), { recursive: true });
  rmSync(temporaryPath, { force: true });
  const database = new DatabaseSync(temporaryPath);
  try {
    // Avant la première table : SQLite ne la change plus ensuite.
    database.exec(`PRAGMA page_size = ${pageSize}`);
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
