/**
 * Garde « base au schéma 1 » (ADR 0008, section 4.4 ; réponse R1 du 4 décembre 2026).
 *
 * Tant que la base lue n'a pas la table `temporal_substitutions` (schéma 1, avant le lot P06), le
 * moteur prend le fichier de base du temporal là où Divinum Officium prend un remplacement de
 * `Tabulae/Tempora/Generale.txt`. Un écart de la passe de fidélité, sur une unité dont un champ de
 * Divinum Officium cite la cible d'un remplacement, est alors classé automatiquement :
 * `vigilia-bug`, raison `r1-pending-temporal-substitutions`, la ligne de `Generale.txt` en preuve. Ces
 * écarts sont comptés à part (`pendingR1`).
 *
 * Les remplacements sont ceux que l'oracle a lus dans la copie (`temporal-substitutions-1960.json`),
 * jamais une liste écrite à la main. Dès que la base a la table (schéma 2), la garde ne joue plus, et
 * `--check` échoue s'il en reste un seul classement.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { validateWithSchema } from '@vigilia/content-schema';
import * as z from 'zod';
import { describeRepositoryPath } from '../paths.ts';
import { TEMPORAL_SUBSTITUTIONS_FILE_NAME } from './oracle-paths.ts';
import {
  TEMPORAL_SUBSTITUTIONS_SOURCE_PATH,
  type TemporalSubstitution,
} from './temporal-substitutions-1960.ts';

/** Raison des classements automatiques de la garde. */
export const R1_PENDING_REASON = 'r1-pending-temporal-substitutions';

/** Table du schéma 2 qui porte les remplacements (ADR 0008, section 4.4). */
export const TEMPORAL_SUBSTITUTIONS_TABLE = 'temporal_substitutions';

/** Ce que la comparaison sait de la base lue : version, table des remplacements, métadonnées. */
export type DatabaseSchemaState = {
  userVersion: number;
  hasTemporalSubstitutions: boolean;
  /** Commit de Divinum Officium noté dans `metadata`, ou `null`. */
  divinumOfficiumCommit: string | null;
  /** Empreinte du contenu notée dans `metadata`, ou `null`. */
  contentFingerprint: string | null;
};

function hasTable(database: DatabaseSync, name: string): boolean {
  const row = database
    .prepare("SELECT 1 AS found FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(name);
  return row !== undefined;
}

function readMetadataValue(database: DatabaseSync, name: string): string | null {
  if (!hasTable(database, 'metadata')) return null;
  const row = database.prepare('SELECT value FROM metadata WHERE name = ?').get(name);
  return row === undefined ? null : String(row.value);
}

/**
 * Version, présence de `temporal_substitutions` et métadonnées, dans une base ouverte.
 * @param database Base ouverte en lecture.
 */
export function readDatabaseSchemaState(database: DatabaseSync): DatabaseSchemaState {
  return {
    userVersion: Number(database.prepare('PRAGMA user_version').get()?.user_version),
    hasTemporalSubstitutions: hasTable(database, TEMPORAL_SUBSTITUTIONS_TABLE),
    divinumOfficiumCommit: readMetadataValue(database, 'divinum_officium_commit'),
    contentFingerprint: readMetadataValue(database, 'content_fingerprint'),
  };
}

/**
 * Ouvre la base en lecture seule et lit son état.
 * @param path Chemin de la base.
 * @throws Error en français si la base manque.
 */
export function readDatabaseSchemaStateFile(path: string): DatabaseSchemaState {
  if (!existsSync(path)) {
    throw new Error(`Base absente : ${describeRepositoryPath(path)}. Lance « npm run contenu:construire ».`);
  }
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    return readDatabaseSchemaState(database);
  } finally {
    database.close();
  }
}

/**
 * Vrai si la garde joue : la base n'a pas la table des remplacements.
 * @param state État de la base.
 */
export function isR1GuardActive(state: DatabaseSchemaState): boolean {
  return !state.hasTemporalSubstitutions;
}

const substitutionSchema = z.strictObject({
  line: z.number().int().positive(),
  from: z.string().min(1),
  to: z.string().min(1),
});

const substitutionsFileSchema = z.strictObject({
  schema: z.literal(1),
  source: z.literal(TEMPORAL_SUBSTITUTIONS_SOURCE_PATH),
  divinumOfficiumCommit: z.string(),
  version: z.string(),
  substitutions: z.array(substitutionSchema),
  excluded: z.array(substitutionSchema),
});

/**
 * Lit les remplacements de 1960 écrits par l'oracle.
 * @param oracleDirectory Dossier des sorties de l'oracle.
 * @throws Error en français si le fichier manque ou est invalide.
 */
export function readOracleTemporalSubstitutions(oracleDirectory: string): TemporalSubstitution[] {
  const path = join(oracleDirectory, TEMPORAL_SUBSTITUTIONS_FILE_NAME);
  const label = describeRepositoryPath(path);
  if (!existsSync(path)) throw new Error(`${label} absent : lance « npm run liturgie:oracle ».`);
  const result = validateWithSchema(substitutionsFileSchema, JSON.parse(readFileSync(path, 'utf8')));
  if (!result.success) throw new Error(`${label} invalide :\n- ${result.problems.join('\n- ')}`);
  return result.data.substitutions;
}

function escapePattern(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
}

/**
 * Remplacements dont la cible est citée par un champ d'une ligne de l'oracle : nom du fichier lu
 * (`Tempora/Quad6-4r`), suivi ou non d'un suffixe de formulaire de messe (`m1`) ou de « .txt ».
 * @param line Ligne de l'oracle (office ou messe).
 * @param substitutions Remplacements de 1960.
 */
export function listCitedSubstitutions(
  line: unknown,
  substitutions: readonly TemporalSubstitution[],
): TemporalSubstitution[] {
  const text = JSON.stringify(line);
  return substitutions.filter((substitution) =>
    new RegExp(`${escapePattern(substitution.to)}(?:m\\d)?(?![A-Za-z0-9])`, 'u').test(text),
  );
}

/**
 * Preuve d'un classement automatique : la ligne de `Generale.txt` (noms de fichiers seulement).
 * @param substitution Remplacement cité.
 */
export function describeR1Evidence(substitution: TemporalSubstitution): string {
  return `${TEMPORAL_SUBSTITUTIONS_SOURCE_PATH} l. ${substitution.line} : ${substitution.from}=${substitution.to}`;
}

/**
 * Problèmes de la garde : `pendingR1` non nul alors que la base a la table. Garde-fou : la garde ne
 * classe rien quand la base a la table, et le fichier des classements refuse la raison réservée.
 * @param state État de la base.
 * @param pendingCount Écarts classés par la garde.
 */
export function listR1GuardProblems(state: DatabaseSchemaState, pendingCount: number): string[] {
  if (isR1GuardActive(state) || pendingCount === 0) return [];
  return [
    `${pendingCount} classement(s) ${R1_PENDING_REASON} avec une base qui a la table ` +
      `${TEMPORAL_SUBSTITUTIONS_TABLE} (schéma ${state.userVersion}) : refusé (ADR 0008, section 4.4).`,
  ];
}
