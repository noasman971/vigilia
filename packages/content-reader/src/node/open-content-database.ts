/**
 * Ouverture d'une base de contenu dans Node (`node:sqlite`), en lecture seule.
 *
 * Seul fichier du paquet qui dépend de Node : sous-chemin `@vigilia/content-reader/node`. L'app ne
 * l'importe jamais ; elle aura son adaptateur `expo-sqlite` (phase 3).
 */
import { existsSync } from 'node:fs';
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import { CONTENT_DATABASE_SCHEMA_VERSION } from '@vigilia/content-schema';
import { readSchemaVersion } from '../calendar-data.ts';
import { ContentDatabaseError } from '../errors.ts';
import type { SqlParameter, SqlRow, SqlRows } from '../sql-rows.ts';

/** Tables que lit le lecteur ; une base sans l'une d'elles est refusée (`corrupt`). */
export const REQUIRED_CONTENT_TABLES = ['metadata', 'texts', 'calendar_entries'] as const;

/** Options d'ouverture. */
export interface OpenContentDatabaseOptions {
  /** Versions de schéma admises ; par défaut, la version courante seulement. */
  readonly acceptedSchemaVersions?: readonly number[];
}

/** Une base ouverte : accès synchrone, version lue, fermeture. */
export interface OpenedContentDatabase {
  readonly rows: SqlRows;
  readonly schemaVersion: number;
  close(): void;
}

/** Adaptateur `SqlRows` : chaque requête n'est préparée qu'une fois. */
function createStatementRows(database: DatabaseSync): SqlRows {
  const statements = new Map<string, StatementSync>();
  return {
    all(sql: string, ...params: readonly SqlParameter[]): readonly SqlRow[] {
      let statement = statements.get(sql);
      if (statement === undefined) {
        statement = database.prepare(sql);
        statements.set(sql, statement);
      }
      return statement.all(...params);
    },
  };
}

/**
 * Ouvre le fichier et commence une transaction de lecture, gardée jusqu'à la fermeture. Sans elle,
 * SQLite prend et rend son verrou de fichier à chaque requête : 0,1 à 0,2 ms par requête mesurés sous
 * Windows, moins de 0,01 ms avec elle (lot P17). Rien n'écrit dans une base de contenu : elle est
 * reconstruite.
 */
function openReadOnly(path: string): DatabaseSync {
  if (!existsSync(path)) throw new ContentDatabaseError('missing', `Base de contenu absente : ${path}.`);
  try {
    const database = new DatabaseSync(path, { readOnly: true });
    database.exec('BEGIN');
    return database;
  } catch (cause) {
    throw new ContentDatabaseError('corrupt', `Base de contenu impossible à ouvrir : ${path}.`, { cause });
  }
}

function readVersionOrFail(rows: SqlRows, path: string): number {
  try {
    return readSchemaVersion(rows);
  } catch (cause) {
    throw new ContentDatabaseError('corrupt', `Base de contenu illisible : ${path}.`, { cause });
  }
}

function checkSchemaVersion(version: number, accepted: readonly number[], path: string): void {
  if (accepted.includes(version)) return;
  throw new ContentDatabaseError(
    'wrong-schema-version',
    `Base de contenu au schéma ${version}, attendu : ${accepted.join(' ou ')} (${path}). Reconstruis-la.`,
  );
}

function checkRequiredTables(rows: SqlRows, path: string): void {
  const tables = new Set(
    rows.all("SELECT name FROM sqlite_master WHERE type = 'table'").map((row) => row.name),
  );
  const missing = REQUIRED_CONTENT_TABLES.filter((table) => !tables.has(table));
  if (missing.length > 0) {
    throw new ContentDatabaseError(
      'corrupt',
      `Base de contenu incomplète, table absente : ${missing.join(', ')} (${path}).`,
    );
  }
}

/**
 * Ouvre une base de contenu en lecture seule et contrôle sa version (`PRAGMA user_version`).
 * @param path Chemin du fichier SQLite.
 * @param options Versions de schéma admises.
 * @throws {ContentDatabaseError} `missing` (fichier absent), `wrong-schema-version` (autre version),
 *   `corrupt` (fichier illisible, ou table du lecteur absente).
 */
export function openContentDatabase(
  path: string,
  options: OpenContentDatabaseOptions = {},
): OpenedContentDatabase {
  const database = openReadOnly(path);
  try {
    const rows = createStatementRows(database);
    const schemaVersion = readVersionOrFail(rows, path);
    checkSchemaVersion(
      schemaVersion,
      options.acceptedSchemaVersions ?? [CONTENT_DATABASE_SCHEMA_VERSION],
      path,
    );
    checkRequiredTables(rows, path);
    return { rows, schemaVersion, close: () => database.close() };
  } catch (error) {
    database.close();
    throw error;
  }
}
