/**
 * Contrôle des transferts (ADR 0008, sections 5.2 et 8.8) : les 70 tables de transfert de 1960 que
 * l'oracle lit (`transfer-tables.json`) face aux transferts que le moteur calcule par règles.
 * Squelette du lot P02 : il lit et compte les tables de l'oracle ; la comparaison table par table est
 * branchée au lot P09 (`transferTables` : 70 sur 70, sous la politique `divinum-officium`).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describeRepositoryPath } from '../paths.ts';
import { parseTransferTables, type TransferTablesFile } from './oracle-line.ts';
import { TRANSFER_TABLES_FILE_NAME } from './oracle-paths.ts';

/** Nombres du contrôle des transferts, au format de `transferTables`. */
export type TransferTablesCounts = {
  /** Tables lues dans l'oracle (70 attendues). */
  tables: number;
  /** Tables comparées au moteur (0 jusqu'au lot P09). */
  compared: number;
  /** Tables identiques. */
  identical: number;
};

/**
 * Lit les tables de transfert de l'oracle.
 * @param oracleDirectory Dossier des sorties de l'oracle.
 * @throws Error en français si le fichier manque ou est invalide.
 */
export function readOracleTransferTables(oracleDirectory: string): TransferTablesFile {
  const path = join(oracleDirectory, TRANSFER_TABLES_FILE_NAME);
  if (!existsSync(path)) {
    throw new Error(`${describeRepositoryPath(path)} absent : lance « npm run liturgie:oracle ».`);
  }
  return parseTransferTables(readFileSync(path, 'utf8'));
}

/**
 * Compte les tables (le moteur ne calcule pas encore de transfert : rien n'est comparé).
 * @param file Tables de l'oracle.
 */
export function checkTransferTables(file: TransferTablesFile): TransferTablesCounts {
  return { tables: file.tables.length, compared: 0, identical: 0 };
}
