/**
 * Contrôle des transferts (ADR 0008, sections 5.2 et 8.8) : les 70 tables de transfert de 1960 que
 * l'oracle lit (`transfer-tables.json`) face aux tables que le moteur calcule par règles (T1 à T17,
 * `computeTransferTable`, options `do` : `DIVINUM_OFFICIUM_TRANSFER_CHOICES`). Une table est identique
 * quand elle a les mêmes clés et les mêmes valeurs, à deux exceptions près, écrites dans
 * `docs/calendrier.md` (« Transferts T1 à T17 ») :
 *
 * - clés `C…` (`C03-20`, `C04-05=Votive/Coronatio`, `Transfer/327.txt` l. 27-28) : anniversaire du
 *   couronnement du pape, lu par `check_coronatio` (`Dir` l. 295-299), pas par `occurrence` ; lot P12
 *   (`papalCoronationAnniversary`) ;
 * - `11-02oct` (`e.txt` l. 34) : fichier que l'occurrence ôte (`hc` l. 376) ; le moteur écrit `X-X`,
 *   même effet (règle `transfer.t9-octave-day-placeholder`, propre à DO).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  computeTransferTable,
  describeTransferYearFromEaster,
  DIVINUM_OFFICIUM_TRANSFER_CHOICES,
} from '@vigilia/liturgy-engine';
import { describeRepositoryPath } from '../paths.ts';
import { parseTransferTables, type TransferTablesFile } from './oracle-line.ts';
import { TRANSFER_TABLES_FILE_NAME } from './oracle-paths.ts';

/** Nombres du contrôle des transferts, au format de `transferTables`. */
export type TransferTablesCounts = {
  /** Tables lues dans l'oracle (70 attendues). */
  tables: number;
  /** Tables comparées au moteur. */
  compared: number;
  /** Tables identiques. */
  identical: number;
};

/** Une table de l'oracle. */
type OracleTransferTable = TransferTablesFile['tables'][number];

/** Clés de l'anniversaire du couronnement, hors des transferts d'offices (lot P12). */
const CORONATION_KEY_PATTERN = /^C/u;

/** Fichier de DO que l'occurrence ôte, et la valeur du moteur qui a le même effet. */
const OCTAVE_DAY_PLACEHOLDER = { doValue: '11-02oct', engineValue: 'X-X' } as const;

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

function readOracleEntries(table: OracleTransferTable): Map<string, string> {
  const entries = Object.entries(table.entries).filter(([key]) => !CORONATION_KEY_PATTERN.test(key));
  return new Map(
    entries.map(([key, value]) => [
      key,
      value === OCTAVE_DAY_PLACEHOLDER.doValue ? OCTAVE_DAY_PLACEHOLDER.engineValue : value,
    ]),
  );
}

function readEngineEntries(table: OracleTransferTable): Map<string, string> {
  const [month, day] = table.easter.split('-').map(Number) as [number, number];
  const year = describeTransferYearFromEaster({ month, day }, table.isLeapYear);
  const computed = computeTransferTable(year, DIVINUM_OFFICIUM_TRANSFER_CHOICES);
  return new Map([...computed].map(([key, entry]) => [key, entry.value]));
}

/**
 * Écarts d'une table : une phrase par clé, sans texte liturgique (clés et noms de fichiers).
 * @param table Table de l'oracle.
 */
export function listTransferTableDifferences(table: OracleTransferTable): string[] {
  const oracle = readOracleEntries(table);
  const engine = readEngineEntries(table);
  const keys = [...new Set([...oracle.keys(), ...engine.keys()])].sort();
  const label = `Pâques ${table.easter}${table.isLeapYear ? ', bissextile' : ''}`;
  return keys
    .filter((key) => oracle.get(key) !== engine.get(key))
    .map((key) => `${label} : ${key} DO=${oracle.get(key) ?? '—'}, moteur=${engine.get(key) ?? '—'}`);
}

/**
 * Compare chaque table de l'oracle à celle du moteur.
 * @param file Tables de l'oracle.
 */
export function checkTransferTables(file: TransferTablesFile): TransferTablesCounts {
  const identical = file.tables.filter((table) => listTransferTableDifferences(table).length === 0).length;
  return { tables: file.tables.length, compared: file.tables.length, identical };
}
