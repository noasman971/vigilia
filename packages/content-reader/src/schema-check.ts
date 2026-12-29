/**
 * Contrôle du schéma d'une base ouverte, commun aux deux adaptateurs : `node:sqlite` et `expo-sqlite`.
 */
import { CONTENT_DATABASE_SCHEMA_VERSION } from '@vigilia/content-schema/database-schema';
import { ContentDatabaseError } from './errors.ts';
import type { SqlRows } from './sql-rows.ts';

/** Tables que lit le lecteur ; une base sans l'une d'elles est refusée (`corrupt`). */
const REQUIRED_CONTENT_TABLES = ['metadata', 'texts', 'calendar_entries'] as const;

/**
 * Refuse une base d'une autre version, ou sans les tables que lit le lecteur.
 * @param rows Accès synchrone à la base.
 * @param schemaVersion Version lue (`readSchemaVersion`).
 * @param name Chemin ou nom de la base, pour les messages.
 * @param acceptedVersions Versions admises ; par défaut, la version courante seulement.
 * @throws {ContentDatabaseError} `wrong-schema-version` ou `corrupt`.
 */
export function checkContentSchema(
  rows: SqlRows,
  schemaVersion: number,
  name: string,
  acceptedVersions: readonly number[] = [CONTENT_DATABASE_SCHEMA_VERSION],
): void {
  if (!acceptedVersions.includes(schemaVersion)) {
    const expected = acceptedVersions.join(' ou ');
    throw new ContentDatabaseError(
      'wrong-schema-version',
      `Base de contenu au schéma ${schemaVersion}, attendu : ${expected} (${name}). Reconstruis-la.`,
    );
  }
  const rowsOfTables = rows.all("SELECT name FROM sqlite_master WHERE type = 'table'");
  const tables = new Set(rowsOfTables.map((row) => row.name));
  const missing = REQUIRED_CONTENT_TABLES.filter((table) => !tables.has(table));
  if (missing.length > 0) {
    throw new ContentDatabaseError(
      'corrupt',
      `Base de contenu incomplète, table absente : ${missing.join(', ')} (${name}).`,
    );
  }
}
