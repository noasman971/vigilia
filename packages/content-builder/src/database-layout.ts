/**
 * Contrôle du contenant d'une base publique : les objets de son schéma, et rien d'autre dans le fichier. Une table
 * ajoutée, ou des pages gardées après un effacement, partiraient avec la base sans qu'aucun autre contrôle les voie.
 */
import { statSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

/** Base à contrôler, et comment en parler. */
export type CheckedDatabase = {
  readonly database: DatabaseSync;
  /** Chemin du fichier. */
  readonly path: string;
  /** Nom dans les messages : « content/build/public.sqlite ». */
  readonly label: string;
  /** Fin des messages : la commande qui reconstruit la base. */
  readonly remedy: string;
};

/** Schéma attendu : tables, index, vues et déclencheurs. */
export type ExpectedSchema = { readonly sql: string; readonly version: number };

/** Noms français des types d'objets de sqlite_master, pour les messages. */
const SCHEMA_OBJECT_TYPE_LABELS: Record<string, string> = {
  table: 'table',
  index: 'index',
  view: 'vue',
  trigger: 'déclencheur',
};

/** Un objet de sqlite_master : table, index, vue ou déclencheur. */
type SchemaObject = { type: string; name: string; tableName: string; sql: string | null };

/**
 * Valeur numérique d'un PRAGMA (`user_version`, `freelist_count`…).
 * @param name Nom du PRAGMA, sans argument.
 */
export function readPragmaNumber(database: DatabaseSync, name: string): number {
  return Number(database.prepare(`PRAGMA ${name}`).get()?.[name]);
}

/** Espaces ramenés à un seul : seule une différence de sens compte. `null` pour un index implicite. */
function normalizeSchemaSql(sql: unknown): string | null {
  return typeof sql === 'string' ? sql.replace(/\s+/g, ' ').trim() : null;
}

/** Objets d'une base, rangés par « type, nom ». */
function readSchemaObjects(database: DatabaseSync): Map<string, SchemaObject> {
  const objects = new Map<string, SchemaObject>();
  for (const row of database.prepare('SELECT type, name, tbl_name, sql FROM sqlite_master').all()) {
    const object: SchemaObject = {
      type: String(row.type),
      name: String(row.name),
      tableName: String(row.tbl_name),
      sql: normalizeSchemaSql(row.sql),
    };
    objects.set(`${object.type} ${object.name}`, object);
  }
  return objects;
}

/** Objets d'une base vide au schéma attendu, créée en mémoire. */
function readExpectedSchemaObjects(sql: string): Map<string, SchemaObject> {
  const reference = new DatabaseSync(':memory:');
  try {
    reference.exec(sql);
    return readSchemaObjects(reference);
  } finally {
    reference.close();
  }
}

function describeSchemaObject(object: SchemaObject): string {
  return `${SCHEMA_OBJECT_TYPE_LABELS[object.type] ?? object.type} « ${object.name} »`;
}

/** Le problème d'un objet présent dans l'une des deux bases au moins, ou `null`. */
function describeSchemaObjectProblem(
  actual: SchemaObject | undefined,
  expected: SchemaObject | undefined,
  schema: string,
): string | null {
  if (actual === undefined && expected !== undefined) {
    return `objet du ${schema} absent : ${describeSchemaObject(expected)}`;
  }
  if (actual !== undefined && expected === undefined) {
    return `objet hors du ${schema} : ${describeSchemaObject(actual)}`;
  }
  if (actual === undefined || expected === undefined) return null;
  if (actual.tableName === expected.tableName && actual.sql === expected.sql) return null;
  return `objet différent du ${schema} : ${describeSchemaObject(actual)}`;
}

/** Objets de la base face à ceux du schéma attendu : une table ajoutée, une vue remplacée, un déclencheur. */
export function checkSchemaObjects(
  { database, label, remedy }: CheckedDatabase,
  { sql, version }: ExpectedSchema,
): string[] {
  const actual = readSchemaObjects(database);
  const expected = readExpectedSchemaObjects(sql);
  const keys = [...new Set([...actual.keys(), ...expected.keys()])].sort();
  return keys
    .map((key) =>
      describeSchemaObjectProblem(actual.get(key), expected.get(key), `schéma version ${version}`),
    )
    .filter((problem) => problem !== null)
    .map((problem) => `${label} : ${problem}. ${remedy}`);
}

/**
 * Octets hors du contenu logique, qui partiraient avec le fichier sans qu'aucun objet ne les montre :
 * pages libres (données supprimées sans VACUUM, par exemple une table française créée puis supprimée)
 * et octets après la dernière page. La construction finit par VACUUM : il ne doit y en avoir aucun.
 */
export function checkStorageLayout({ database, path, label, remedy }: CheckedDatabase): string[] {
  const problems: string[] = [];
  const freePageCount = readPragmaNumber(database, 'freelist_count');
  if (freePageCount !== 0) {
    problems.push(`${freePageCount} page(s) libre(s), où des données supprimées peuvent rester`);
  }
  const expectedSize = readPragmaNumber(database, 'page_count') * readPragmaNumber(database, 'page_size');
  const fileSize = statSync(path).size;
  if (fileSize !== expectedSize) {
    problems.push(
      `fichier de ${fileSize} octets pour ${expectedSize} octets de pages : octets hors de la base`,
    );
  }
  return problems.map((problem) => `${label} : ${problem}. ${remedy}`);
}
