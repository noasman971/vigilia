/**
 * Ouverture d'une base de contenu par une API synchrone à la façon d'`expo-sqlite`.
 *
 * Module pur : la connexion arrive ouverte. Les tests en donnent une de `node:sqlite`.
 */
import {
  checkContentSchema,
  createTextLookup,
  readCalendarData,
  readSchemaVersion,
  type SqlParameter,
  type SqlRow,
  type SqlRows,
} from '@vigilia/content-reader';
import type { OpenContent } from './content-state.ts';

/** Requête préparée (`SQLiteStatement` d'`expo-sqlite`). */
type ContentStatement = {
  executeSync<T>(parameters: SqlParameter[]): { getAllSync(): T[] };
};

/** Connexion (`SQLiteDatabase` d'`expo-sqlite`). Sa fermeture finalise les requêtes et la transaction. */
export type ContentConnection = {
  execSync(sql: string): void;
  prepareSync(sql: string): ContentStatement;
  closeSync(): void;
};

/** Chaque requête n'est préparée qu'une fois : `getAllSync` de la base la prépare à chaque appel. */
function createStatementRows(connection: ContentConnection): SqlRows {
  const statements = new Map<string, ContentStatement>();
  return {
    all(sql, ...parameters) {
      let statement = statements.get(sql);
      if (statement === undefined) {
        statement = connection.prepareSync(sql);
        statements.set(sql, statement);
      }
      return statement.executeSync<SqlRow>([...parameters]).getAllSync();
    },
  };
}

/**
 * Contrôle la base, puis lit son calendrier. La connexion est fermée si la base est refusée.
 * @param name Nom de la base, pour les messages.
 * @throws {ContentDatabaseError} Autre version du schéma, ou base illisible.
 */
export function createOpenContent(connection: ContentConnection, name: string): OpenContent {
  const close = () => connection.closeSync();
  try {
    // `expo-sqlite` n'ouvre pas en lecture seule : `query_only` refuse toute écriture. La transaction,
    // gardée jusqu'à la fermeture, évite un verrou de fichier par requête.
    connection.execSync('PRAGMA query_only = 1; BEGIN');
    const rows = createStatementRows(connection);
    checkContentSchema(rows, readSchemaVersion(rows), name);
    const data = readCalendarData(rows);
    return { rows, data, texts: createTextLookup(rows), fingerprint: data.contentFingerprint, close };
  } catch (error) {
    close();
    throw error;
  }
}
