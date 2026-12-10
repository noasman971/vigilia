/**
 * Contrôle croisé des remplacements du temporal (ADR 0008, sections 4.4 et 8.8) : la table
 * `temporal_substitutions` de la base (schéma 2, écrite par content-builder) égale les lignes 1960 de
 * `Tabulae/Tempora/Generale.txt` que l'outil de l'oracle lit dans la copie
 * (`temporal-substitutions-1960.json`). Les deux lectures suivent le même algorithme, écrit deux fois :
 * elles ne sont pas indépendantes. Ce contrôle vérifie que la table égale la copie (base construite de
 * la même copie, table écrite puis relue sans perte), pas que la lecture est fidèle à `load_tempora`
 * de Divinum Officium : une erreur commune aux deux lectures lui échappe. La fidélité est testée par
 * `test-oracle/temporal-substitutions.test.ts` (`npm run test:oracle`, Perl de Divinum Officium).
 *
 * Sans la table (base au schéma 1), rien n'est contrôlé : la garde R1 joue à la place (`r1-pending.ts`).
 */
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { describeRepositoryPath } from '../paths.ts';
import { TEMPORAL_SUBSTITUTIONS_TABLE } from './r1-pending.ts';
import type { TemporalSubstitution } from './temporal-substitutions-1960.ts';

/** Un remplacement, sans numéro de ligne : la table n'en garde pas. */
export type TemporalSubstitutionPair = { from: string; to: string };

/** Résultat du contrôle croisé. */
export type TemporalSubstitutionsCheck = {
  /** Lignes de la table ; `null` si la base n'a pas la table (schéma 1). */
  table: number | null;
  /** Remplacements lus par l'outil de l'oracle. */
  oracle: number;
  /** Remplacements égaux des deux côtés (même fichier remplacé, même fichier lu). */
  identical: number;
  /** Raisons d'échec de `--check`, sans texte liturgique : des noms de fichiers. */
  problems: string[];
};

function hasTable(database: DatabaseSync): boolean {
  return (
    database
      .prepare("SELECT 1 AS found FROM sqlite_master WHERE type = 'table' AND name = ?")
      .get(TEMPORAL_SUBSTITUTIONS_TABLE) !== undefined
  );
}

/**
 * Lit la table des remplacements d'une base.
 * @param path Chemin de la base.
 * @returns Les remplacements triés par fichier remplacé, ou `null` sans la table.
 * @throws Error en français si la base manque.
 */
export function readDatabaseTemporalSubstitutions(path: string): TemporalSubstitutionPair[] | null {
  if (!existsSync(path)) throw new Error(`Base absente : ${describeRepositoryPath(path)}.`);
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    if (!hasTable(database)) return null;
    return database
      .prepare(`SELECT from_file, to_file FROM ${TEMPORAL_SUBSTITUTIONS_TABLE} ORDER BY from_file`)
      .all()
      .map((row) => ({ from: String(row.from_file), to: String(row.to_file) }));
  } finally {
    database.close();
  }
}

function describePair(pair: TemporalSubstitutionPair | undefined): string {
  return pair === undefined ? 'absent' : `${pair.from}=${pair.to}`;
}

/**
 * Compare la table de la base aux lignes de l'oracle, fichier remplacé par fichier remplacé.
 * @param table Remplacements de la base, ou `null` sans la table.
 * @param oracle Remplacements lus par l'outil de l'oracle.
 */
export function checkTemporalSubstitutions(
  table: readonly TemporalSubstitutionPair[] | null,
  oracle: readonly TemporalSubstitution[],
): TemporalSubstitutionsCheck {
  if (table === null) return { table: null, oracle: oracle.length, identical: 0, problems: [] };
  const tableByFile = new Map(table.map((pair) => [pair.from, pair]));
  const oracleByFile = new Map(oracle.map((entry) => [entry.from, { from: entry.from, to: entry.to }]));
  const files = [...new Set([...tableByFile.keys(), ...oracleByFile.keys()])].sort();
  const different = files.filter((file) => tableByFile.get(file)?.to !== oracleByFile.get(file)?.to);
  const problems = different.map(
    (file) =>
      `remplacement du temporal différent de Generale.txt (ADR 0008, section 8.8) : ${file}, ` +
      `base ${describePair(tableByFile.get(file))}, oracle ${describePair(oracleByFile.get(file))}`,
  );
  return { table: table.length, oracle: oracle.length, identical: files.length - different.length, problems };
}
