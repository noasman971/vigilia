/**
 * Accès minimal et synchrone à une base SQLite, et lecture sûre des colonnes.
 *
 * Un adaptateur de quelques lignes suffit : `node:sqlite` (`@vigilia/content-reader/node`) dans Node,
 * `expo-sqlite` dans l'app (phase 3 ; API synchrone `getAllSync` **supposée**, ADR 0008, 4.2).
 */
import { ContentDatabaseError } from './errors.ts';

/** Paramètre d'une requête : texte ou nombre. */
export type SqlParameter = string | number;

/** Une ligne de résultat, colonne → valeur, avant contrôle des types. */
export type SqlRow = Readonly<Record<string, unknown>>;

/** Exécute une requête de lecture et rend toutes ses lignes. */
export interface SqlRows {
  all(sql: string, ...params: readonly SqlParameter[]): readonly SqlRow[];
}

function describeColumn(row: SqlRow, column: string): string {
  const value = row[column];
  return `colonne « ${column} » : ${value === null ? 'NULL' : typeof value} inattendu`;
}

/**
 * Lit une colonne de texte.
 * @throws {ContentDatabaseError} `corrupt` si la valeur n'est pas un texte.
 */
export function readTextColumn(row: SqlRow, column: string): string {
  const value = row[column];
  if (typeof value !== 'string') {
    throw new ContentDatabaseError('corrupt', `Base de contenu incohérente, ${describeColumn(row, column)}.`);
  }
  return value;
}

/**
 * Lit une colonne d'entier (`number`, ou `bigint` dans les bornes de `number`).
 * @throws {ContentDatabaseError} `corrupt` si la valeur n'est pas un entier sûr.
 */
export function readIntegerColumn(row: SqlRow, column: string): number {
  const value = row[column];
  const number = typeof value === 'bigint' ? Number(value) : value;
  if (typeof number !== 'number' || !Number.isSafeInteger(number)) {
    throw new ContentDatabaseError('corrupt', `Base de contenu incohérente, ${describeColumn(row, column)}.`);
  }
  return number;
}

/**
 * Lit une colonne booléenne stockée en 0 ou 1 (`is_day_dependent`).
 * @throws {ContentDatabaseError} `corrupt` pour toute autre valeur.
 */
export function readFlagColumn(row: SqlRow, column: string): boolean {
  const value = readIntegerColumn(row, column);
  if (value !== 0 && value !== 1) {
    throw new ContentDatabaseError(
      'corrupt',
      `Base de contenu incohérente, colonne « ${column} » : ${value}.`,
    );
  }
  return value === 1;
}
