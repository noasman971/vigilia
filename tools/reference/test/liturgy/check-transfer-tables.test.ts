// Contrôle des transferts (lot P09) : tables de l'oracle face aux tables calculées par le moteur, avec
// les deux exceptions écrites (clés « C… » du couronnement, « 11-02oct »). Tables construites ici :
// ni oracle, ni base.
import { describe, expect, it } from 'vitest';
import {
  computeTransferTable,
  describeTransferYearFromEaster,
  DIVINUM_OFFICIUM_TRANSFER_CHOICES,
} from '@vigilia/liturgy-engine';
import {
  checkTransferTables,
  listTransferTableDifferences,
} from '../../src/liturgy/check-transfer-tables.ts';
import { TRANSFER_TABLES_SCHEMA_VERSION, type TransferTablesFile } from '../../src/liturgy/oracle-line.ts';

type OracleTable = TransferTablesFile['tables'][number];

/** Table de l'oracle telle que DO l'écrirait, à partir de celle du moteur. */
function createOracleTable(easter: string, isLeapYear: boolean, sampleYear: number): OracleTable {
  const [month, day] = easter.split('-').map(Number) as [number, number];
  const table = computeTransferTable(
    describeTransferYearFromEaster({ month, day }, isLeapYear),
    DIVINUM_OFFICIUM_TRANSFER_CHOICES,
  );
  const entries = Object.fromEntries([...table].map(([key, entry]) => [key, entry.value]));
  return { easter, isLeapYear, sampleYear, entries };
}

function createFile(tables: OracleTable[]): TransferTablesFile {
  return { schema: TRANSFER_TABLES_SCHEMA_VERSION, version: 'Rubrics 1960 - 1960', type: 'Transfer', tables };
}

describe('checkTransferTables', () => {
  it('table identique : mêmes clés, mêmes valeurs', () => {
    const table = createOracleTable('04-05', false, 2026);
    expect(listTransferTableDifferences(table)).toEqual([]);
    expect(checkTransferTables(createFile([table]))).toEqual({ tables: 1, compared: 1, identical: 1 });
  });

  it('clés « C… » du couronnement ignorées ; « 11-02oct » de DO vaut « X-X » du moteur', () => {
    // 2025 : Pâques le 20 avril, 2 novembre un dimanche (T9).
    const table = createOracleTable('04-20', false, 2025);
    expect(table.entries['11-02']).toBe('X-X');
    const oracle = {
      ...table,
      entries: { ...table.entries, '11-02': '11-02oct', 'C04-05': 'Votive/Coronatio' },
    };
    expect(listTransferTableDifferences(oracle)).toEqual([]);
  });

  it('écart : une phrase par clé, sans texte liturgique', () => {
    const table = createOracleTable('04-05', false, 2026);
    const changed = { ...table, entries: { ...table.entries, '06-30': '06-29' } };
    expect(listTransferTableDifferences(changed)).toEqual(['Pâques 04-05 : 06-30 DO=06-29, moteur=—']);
    expect(checkTransferTables(createFile([table, changed]))).toEqual({
      tables: 2,
      compared: 2,
      identical: 1,
    });
  });
});
