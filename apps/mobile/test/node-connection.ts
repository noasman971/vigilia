// Connexion `node:sqlite` à la forme d'`expo-sqlite`, pour les tests qui ouvrent une base dans Node.
import type { DatabaseSync } from 'node:sqlite';
import type { ContentConnection } from '../src/content/open-content.ts';

export function createNodeConnection(database: DatabaseSync): ContentConnection {
  return {
    execSync: (sql) => database.exec(sql),
    prepareSync(sql) {
      const statement = database.prepare(sql);
      return {
        executeSync: <T>(parameters: (string | number)[]) => ({
          getAllSync: () => statement.all(...parameters) as T[],
        }),
      };
    },
    closeSync: () => database.close(),
  };
}
