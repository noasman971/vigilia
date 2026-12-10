// Transferts T1 à T17 (lot P09 ; ADR 0008, section 5.2 ; docs/calendrier.md, « Transferts T1 à T17 »).
// Années 2020-2050 de l'ADR, et années hors de cet intervalle pour T15 et T16 (Pâques le 22 et le
// 24 avril, tables 422.txt et 424.txt de DO). Les 70 tables entières sont comparées à l'oracle par
// tools/reference (transferTables, 70 sur 70).
import { describe, expect, it } from 'vitest';
import {
  computeTransferTable,
  describeTransferYear,
  describeTransferYearFromEaster,
  DIVINUM_OFFICIUM_TRANSFER_CHOICES,
  type RuleId,
  type TransferChoices,
  type TransferTable,
} from '../../src/index.ts';

function tableOf(year: number, choices: TransferChoices = DIVINUM_OFFICIUM_TRANSFER_CHOICES): TransferTable {
  return computeTransferTable(describeTransferYear(year), choices);
}

function tableOfEaster(easter: string, isLeapYear = false): TransferTable {
  const [month, day] = easter.split('-').map(Number) as [number, number];
  return computeTransferTable(
    describeTransferYearFromEaster({ month, day }, isLeapYear),
    DIVINUM_OFFICIUM_TRANSFER_CHOICES,
  );
}

/** Lignes « année-clé=valeur » d'une règle, de 2020 à 2050. */
function listRuleEntries(ruleId: RuleId): string[] {
  const lines: string[] = [];
  for (let year = 2020; year <= 2050; year += 1) {
    for (const [key, entry] of tableOf(year)) {
      if (entry.ruleId === ruleId) lines.push(`${year}-${key}=${entry.value}`);
    }
  }
  return lines;
}

const yearsOf = (lines: readonly string[]) => [...new Set(lines.map((line) => Number(line.slice(0, 4))))];

describe('describeTransferYear', () => {
  it('Pâques en jour de l’année, et année bissextile', () => {
    expect(describeTransferYear(2026)).toEqual({ isLeapYear: false, easter: 95 });
    expect(describeTransferYear(2024)).toEqual({ isLeapYear: true, easter: 91 });
    expect(describeTransferYearFromEaster({ month: 4, day: 5 }, false)).toEqual(describeTransferYear(2026));
  });
});

describe('T1 Saint Nom (CR n. 17a)', () => {
  it('dimanche du 2 au 5 janvier, sinon le 2 ; chaque année', () => {
    const lines = listRuleEntries('transfer.t1-holy-name');
    expect(lines).toHaveLength(31);
    expect(lines.slice(0, 7)).toEqual([
      '2020-01-05=Tempora/Nat2-0',
      '2021-01-03=Tempora/Nat2-0',
      '2022-01-02=Tempora/Nat2-0',
      '2023-01-02=Tempora/Nat2-0',
      '2024-01-02=Tempora/Nat2-0',
      '2025-01-05=Tempora/Nat2-0',
      '2026-01-04=Tempora/Nat2-0',
    ]);
    expect(tableOf(2026).get('01-04')?.decisionId).toBe('holyNamePlacement');
  });
});

describe('T2 Christ-Roi (CR n. 17d)', () => {
  it('dernier dimanche d’octobre, du 25 au 31', () => {
    const lines = listRuleEntries('transfer.t2-christ-the-king');
    expect(lines).toHaveLength(31);
    for (const line of lines) expect(line).toMatch(/^\d{4}-10-(?:2[5-9]|3[01])=10-DUr$/u);
    expect(tableOf(2026).get('10-25')?.value).toBe('10-DUr');
  });
});

describe('T3 dimanche dans l’octave de Noël (CR n. 69)', () => {
  it('du 26 au 31 décembre ; Nat1-0a le 29 ; rien quand Noël est un dimanche', () => {
    const lines = listRuleEntries('transfer.t3-christmas-octave-sunday');
    expect(lines).toHaveLength(26);
    expect(lines).toContain('2024-12-29=Tempora/Nat1-0a');
    expect(lines).toContain('2026-12-27=Tempora/Nat1-0');
    expect(yearsOf(lines)).not.toContain(2022);
    expect(yearsOf(lines)).not.toContain(2033);
  });
});

describe('T4 vigile de Noël un dimanche (CR n. 30a)', () => {
  it('12-24s', () => {
    expect(listRuleEntries('transfer.t4-christmas-eve-sunday')).toEqual([
      '2023-12-24=12-24s',
      '2028-12-24=12-24s',
      '2034-12-24=12-24s',
      '2045-12-24=12-24s',
    ]);
  });
});

describe('T5 vigile un dimanche, omise (CR n. 33)', () => {
  it('23 juin et 14 août ; le 28 juin et le 9 août sont à la branche c3 (lot P10)', () => {
    expect(listRuleEntries('transfer.t5-vigil-on-sunday')).toEqual([
      '2022-08-14=X-X',
      '2024-06-23=X-X',
      '2030-06-23=X-X',
      '2033-08-14=X-X',
      '2039-08-14=X-X',
      '2041-06-23=X-X',
      '2044-08-14=X-X',
      '2047-06-23=X-X',
      '2050-08-14=X-X',
    ]);
    expect(tableOf(2024).get('06-23')?.decisionId).toBe('vigilsOmitted');
  });
});

describe('T6 S. Laurent un dimanche (CR n. 16, 33)', () => {
  it('vigile du 9 août : 08-09cc', () => {
    expect(yearsOf(listRuleEntries('transfer.t6-lawrence-on-sunday'))).toEqual([2025, 2031, 2036, 2042]);
    expect(tableOf(2025).get('08-09')?.value).toBe('08-09cc');
  });
});

describe('T7 fête du Seigneur de IIe classe un dimanche (CR n. 16a, 111b)', () => {
  it('6 août et 9 novembre : même fichier, sans sa commémoraison', () => {
    expect(listRuleEntries('transfer.t7-lords-feast-on-sunday')).toEqual([
      '2023-08-06=08-06',
      '2025-11-09=11-09',
      '2028-08-06=08-06',
      '2031-11-09=11-09',
      '2034-08-06=08-06',
      '2036-11-09=11-09',
      '2042-11-09=11-09',
      '2045-08-06=08-06',
    ]);
  });
});

describe('T8 16 juillet un samedi (propre à DO)', () => {
  it('07-16sab', () => {
    expect(yearsOf(listRuleEntries('transfer.t8-carmel-on-saturday'))).toEqual([
      2022, 2033, 2039, 2044, 2050,
    ]);
  });
});

describe('T9 Défunts un dimanche (CR n. 16b, 91, 96b)', () => {
  it('le 2 ôté (11-02oct de DO : X-X), les Défunts le lundi 3', () => {
    const lines = listRuleEntries('transfer.t9-all-souls-on-sunday');
    expect(yearsOf(lines)).toEqual([2025, 2031, 2036, 2042]);
    expect(tableOf(2025).get('11-02')).toMatchObject({ value: 'X-X', decisionId: 'allSoulsOnSunday' });
    expect(tableOf(2025).get('11-03')).toMatchObject({ value: '11-03sec', decisionId: null });
  });
});

describe('T10 Purification un dimanche avant le Carême (CR n. 16a)', () => {
  it('02-02-quadp de la Septuagésime à la Quinquagésime seulement', () => {
    expect(listRuleEntries('transfer.t10-purification-on-pre-lent-sunday')).toEqual([
      '2042-02-02=02-02-quadp',
      '2048-02-02=02-02-quadp',
    ]);
    // 2025 : le 2 février est un dimanche avant la Septuagésime (16 février) : pas de ligne.
    expect(tableOf(2025).has('02-02')).toBe(false);
  });
});

describe('T11 Annonciation empêchée (CR n. 96, 96a)', () => {
  it('jour libre suivant ; après Pâques, lundi après le dimanche in Albis', () => {
    expect(listRuleEntries('transfer.t11-annunciation-impeded')).toEqual([
      '2024-04-08=03-25',
      '2027-04-05=03-25',
      '2029-04-09=03-25',
      '2032-04-05=03-25',
      '2035-04-02=03-25',
      '2040-04-09=03-25',
      '2043-04-06=03-25',
      '2046-04-02=03-25',
    ]);
  });
});

describe('T12 S. Joseph empêché (CR n. 96-98)', () => {
  it('le 20 mars, ou après l’Annonciation quand les deux sont reportés après Pâques', () => {
    expect(listRuleEntries('transfer.t12-joseph-impeded')).toEqual([
      '2023-03-20=03-19',
      '2028-03-20=03-19',
      '2034-03-20=03-19',
      '2035-04-03=03-19',
      '2045-03-20=03-19',
      '2046-04-03=03-19',
    ]);
  });

  it('option joseph-first : l’ordre s’inverse en 2035 et 2046 seulement', () => {
    const josephFirst = {
      ...DIVINUM_OFFICIUM_TRANSFER_CHOICES,
      annunciationAndJosephAfterEaster: 'joseph-first',
    } as const;
    expect(tableOf(2035, josephFirst).get('04-02')?.value).toBe('03-19');
    expect(tableOf(2035, josephFirst).get('04-03')?.value).toBe('03-25');
    expect(tableOf(2024, josephFirst).get('04-08')?.value).toBe('03-25');
    expect(tableOf(2023, josephFirst).get('03-20')?.value).toBe('03-19');
  });
});

describe('T13 S. Joseph artisan empêché (CR n. 96)', () => {
  it('2038 seulement en 2020-2050 ; un 1er mai dimanche garde la fête', () => {
    expect(listRuleEntries('transfer.t13-joseph-worker-impeded')).toEqual(['2038-05-03=05-01r']);
    expect(tableOf(2022).has('05-02')).toBe(false);
    expect(tableOfEaster('03-23').get('05-02')?.value).toBe('05-01r');
  });
});

describe('T14 Nativité de S. Jean-Baptiste empêchée (CR n. 33, 96, 97)', () => {
  it('le 25, vigile du 23 omise (X/X)', () => {
    expect(yearsOf(listRuleEntries('transfer.t14-john-baptist-impeded'))).toEqual([2022, 2033, 2038, 2044]);
    expect(tableOf(2022).get('06-25')?.value).toBe('06-24');
    expect(tableOf(2022).get('06-23')).toMatchObject({ value: 'X/X', decisionId: null });
  });

  it('la ligne X/X de la vigile a sa propre règle : son jour n’est pas celui où la fête arrive', () => {
    expect(listRuleEntries('transfer.transferred-feast-vigil-omitted')).toEqual([
      '2022-06-23=X/X',
      '2033-06-23=X/X',
      '2038-06-23=X/X',
      '2044-06-23=X/X',
    ]);
    expect(listRuleEntries('transfer.t14-john-baptist-impeded')).toEqual([
      '2022-06-25=06-24',
      '2033-06-25=06-24',
      '2038-06-25=06-24',
      '2044-06-25=06-24',
    ]);
  });
});

describe('T15 Ss. Pierre et Paul sous le Sacré-Cœur (CR n. 33, 96, 97)', () => {
  it('aucune année de 2020-2050 ; Pâques le 22 avril (422.txt l. 28-30) : le 30, vigile omise', () => {
    expect(listRuleEntries('transfer.t15-peter-paul-impeded')).toEqual([]);
    const table = tableOfEaster('04-22');
    expect(table.get('06-30')?.value).toBe('06-29');
    expect(table.get('06-28')).toMatchObject({
      value: 'X/X',
      ruleId: 'transfer.transferred-feast-vigil-omitted',
      decisionId: null,
    });
    expect(table.get('06-30')?.ruleId).toBe('transfer.t15-peter-paul-impeded');
  });
});

describe('T16 Précieux Sang sous le Sacré-Cœur (CR n. 96)', () => {
  it('aucune année de 2020-2050 ; Pâques le 24 avril (424.txt l. 31) : le 4 juillet', () => {
    expect(listRuleEntries('transfer.t16-precious-blood-impeded')).toEqual([]);
    expect(tableOfEaster('04-24').get('07-04')?.value).toBe('07-01');
  });
});

describe('T17 dimanche des Missions un 20 octobre (propre à DO)', () => {
  it('option do : Commune/Propaganda à la place du sanctoral', () => {
    expect(listRuleEntries('transfer.t17-mission-sunday')).toEqual([
      '2024-10-20=../Commune/Propaganda',
      '2030-10-20=../Commune/Propaganda',
      '2041-10-20=../Commune/Propaganda',
      '2047-10-20=../Commune/Propaganda',
    ]);
  });

  it('option sub-unica : aucune ligne, le sanctoral du 20 reste', () => {
    const subUnica = { ...DIVINUM_OFFICIUM_TRANSFER_CHOICES, missionSundayCollect: 'sub-unica' } as const;
    expect(tableOf(2024, subUnica).has('10-20')).toBe(false);
  });
});

/** Table de Pâques le 23 mars, année commune (`Transfer/323.txt` et la lettre dominicale `e`). */
const EASTER_03_23_ENTRIES = [
  '01-05=Tempora/Nat2-0 transfer.t1-holy-name',
  '02-02=02-02-quadp transfer.t10-purification-on-pre-lent-sunday',
  '03-31=03-25 transfer.t11-annunciation-impeded',
  '04-01=03-19 transfer.t12-joseph-impeded',
  '05-02=05-01r transfer.t13-joseph-worker-impeded',
  '08-09=08-09cc transfer.t6-lawrence-on-sunday',
  '10-26=10-DUr transfer.t2-christ-the-king',
  '11-02=X-X transfer.t9-all-souls-on-sunday',
  '11-03=11-03sec transfer.t9-all-souls-on-sunday',
  '11-09=11-09 transfer.t7-lords-feast-on-sunday',
  '12-28=Tempora/Nat1-0 transfer.t3-christmas-octave-sunday',
];

describe('table entière', () => {
  it('Pâques le 23 mars, année commune : une ligne par règle qui joue, aucune perdue', () => {
    // Aucune clé n'est écrite deux fois dans les 70 tables (copie instrumentée, relecture de P09) : la
    // règle d'ordre de computeTransferTable (la dernière l'emporte) n'est pas exercée par les données.
    const table = tableOfEaster('03-23');
    expect([...table].map(([key, entry]) => `${key}=${entry.value} ${entry.ruleId}`).sort()).toEqual(
      EASTER_03_23_ENTRIES,
    );
  });
});
