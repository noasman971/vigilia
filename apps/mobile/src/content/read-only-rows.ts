/** Lecture seule d'une base par une API synchrone à la façon d'`expo-sqlite`. Pur : la connexion arrive ouverte. */
import type { SqlParameter, SqlRow, SqlRows } from '@vigilia/content-reader';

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
 * Passe la connexion en lecture seule et ouvre sa transaction, gardée jusqu'à la fermeture : elle évite un
 * verrou de fichier par requête. `expo-sqlite` n'ouvre pas en lecture seule : `query_only` refuse toute écriture.
 */
export function openReadOnlyRows(connection: ContentConnection): SqlRows {
  connection.execSync('PRAGMA query_only = 1; BEGIN');
  return createStatementRows(connection);
}
