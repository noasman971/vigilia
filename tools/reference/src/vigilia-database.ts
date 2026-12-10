/**
 * Lecture de la base à comparer : schéma 0 (phase 0), 1 ou 2, reconnu par `PRAGMA user_version` et par
 * ses tables (`readComparableDatabase` de content-builder).
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import {
  readComparableDatabase,
  type ComparableText,
  type ContentDatabaseSchema,
} from '@vigilia/content-builder';

/** Ce que la comparaison sait de la base lue. */
export type VigiliaDatabase = {
  schemaVersion: ContentDatabaseSchema;
  /** Empreinte du contenu notée dans `metadata` (schémas 1 et 2), sinon `null`. */
  contentFingerprint: string | null;
  /** Commit de Divinum Officium noté dans `metadata` (schémas 1 et 2), sinon `null`. */
  divinumOfficiumCommit: string | null;
  texts: ComparableText[];
};

function readMetadataValue(database: DatabaseSync, name: string): string | null {
  const row = database.prepare('SELECT value FROM metadata WHERE name = ?').get(name);
  return row === undefined ? null : String(row.value);
}

/**
 * Lit une base ouverte.
 * @param database Base ouverte en lecture (fichier ou mémoire).
 * @throws Error en français si le schéma n'est ni 0, ni 1, ni 2.
 */
export function readVigiliaDatabase(database: DatabaseSync): VigiliaDatabase {
  const comparable = readComparableDatabase(database);
  const hasMetadata = comparable.schemaVersion !== 0;
  return {
    schemaVersion: comparable.schemaVersion,
    contentFingerprint: hasMetadata ? readMetadataValue(database, 'content_fingerprint') : null,
    divinumOfficiumCommit: hasMetadata ? readMetadataValue(database, 'divinum_officium_commit') : null,
    texts: comparable.texts,
  };
}

/**
 * Ouvre une base en lecture seule et la lit.
 * @param path Chemin du fichier SQLite.
 */
export function readVigiliaDatabaseFile(path: string): VigiliaDatabase {
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    return readVigiliaDatabase(database);
  } finally {
    database.close();
  }
}

/**
 * SHA-256 du fichier de la base (« sha256:<hex> »), pour noter quelle base a été lue, schéma 0 compris.
 * @param path Chemin du fichier SQLite.
 */
export function computeFileSha256(path: string): string {
  return `sha256:${createHash('sha256').update(readFileSync(path)).digest('hex')}`;
}
