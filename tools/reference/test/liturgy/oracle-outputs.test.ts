// Lecture et contrôle des sorties de l'oracle par la comparaison ; tables de transfert ; Laudes = messe 1.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkTransferTables, readOracleTransferTables } from '../../src/liturgy/check-transfer-tables.ts';
import { toComparableMass, toComparableOffice } from '../../src/liturgy/comparable-day.ts';
import { isLaudesEqualToFirstMass } from '../../src/liturgy/oracle-consistency.ts';
import { computeSha256Label } from '../../src/liturgy/oracle-fingerprints.ts';
import { readComparedOracleManifest, readOracleYear } from '../../src/liturgy/oracle-outputs.ts';
import {
  FIXTURE_COMMIT,
  createFixturePaths,
  removeFixturePaths,
  writeFixtureOracle,
} from './liturgy-fixtures.ts';
import {
  createMassLine,
  createOfficeLine,
  createOrdinaryLines,
  createProperLine,
} from './oracle-fixtures.ts';

afterEach(removeFixturePaths);

const ORDINARY = createOrdinaryLines({ '$Oratio ficta': 'Textus.' }, [
  { date: '2030-01-01', script: 'Primus.', calls: { '&Ficta': 'Alter.' } },
  { date: '2030-01-02', script: 'Secundus.', calls: {} },
]);

function writeYear(ordinary?: typeof ORDINARY): string {
  const { oracle } = createFixturePaths();
  writeFixtureOracle(oracle, [
    {
      year: 2030,
      office: [createOfficeLine('2030-01-01'), createOfficeLine('2030-01-02')],
      masses: [
        createMassLine('2030-01-01', { massNumber: 2 }),
        createMassLine('2030-01-01'),
        createMassLine('2030-01-02'),
      ],
      propers: [createProperLine('2030-01-01'), createProperLine('2030-01-02')],
      ...(ordinary === undefined ? {} : { ordinary }),
    },
  ]);
  return oracle;
}

const NONE = new Set<string>();

describe('readOracleYear', () => {
  it('range les lignes par date ; messes par numéro ; empreinte = celle du fichier sans jour ôté', () => {
    const oracle = writeYear();
    const year = readOracleYear(oracle, 2030, {
      shouldParsePropers: true,
      shouldReadOrdinary: false,
      fingerprintExcludedDates: NONE,
      excludedDates: NONE,
    });
    expect([...year.office.keys()]).toEqual(['2030-01-01', '2030-01-02']);
    expect(year.masses.get('2030-01-01')?.map((line) => line.massNumber)).toEqual([1, 2]);
    expect(year.propers?.get('2030-01-02|1')).toHaveLength(1);
    expect(year.properLineCount).toBe(2);
    expect(year.ordinary).toBeNull();
    expect(year.fingerprints['horas-2030.jsonl']).toBe(
      computeSha256Label(readFileSync(join(oracle, 'horas-2030.jsonl'))),
    );
  });

  it('ôte un jour de l’empreinte partout, et de la comparaison seulement si demandé', () => {
    const oracle = writeYear();
    const day = new Set(['2030-01-02']);
    const kept = readOracleYear(oracle, 2030, {
      shouldParsePropers: false,
      shouldReadOrdinary: false,
      fingerprintExcludedDates: day,
      excludedDates: NONE,
    });
    const removed = readOracleYear(oracle, 2030, {
      shouldParsePropers: false,
      shouldReadOrdinary: false,
      fingerprintExcludedDates: day,
      excludedDates: day,
    });
    expect(kept.office.size).toBe(2);
    expect(removed.office.size).toBe(1);
    expect(kept.propers).toBeNull();
    expect(kept.fingerprints).toEqual(removed.fingerprints);
    expect(kept.fingerprints['horas-2030.jsonl']).not.toBe(
      computeSha256Label(readFileSync(join(oracle, 'horas-2030.jsonl'))),
    );
  });
});

describe('readOracleYear, ordinaire', () => {
  const read = (oracle: string, fingerprintExcludedDates = NONE, excludedDates = NONE) =>
    readOracleYear(oracle, 2030, {
      shouldParsePropers: false,
      shouldReadOrdinary: true,
      fingerprintExcludedDates,
      excludedDates,
    });

  it('retrouve les textes de chaque messe et les prières', () => {
    const { ordinary } = read(writeYear(ORDINARY));
    expect([...ordinary!.masses.keys()]).toEqual(['2030-01-01|1', '2030-01-02|1']);
    expect(ordinary!.masses.get('2030-01-01|1')).toMatchObject({ script: 'Primus.', finalText: null });
    expect(ordinary!.masses.get('2030-01-01|1')?.calls).toEqual(new Map([['&Ficta', 'Alter.']]));
    expect(ordinary!.prayers).toEqual(new Map([['$Oratio ficta', 'Textus.']]));
  });

  it('empreinte : celle des messes et des prières, sans les définitions ni le jour ôté', () => {
    const name = 'ordinary-2030.jsonl';
    const full = read(writeYear(ORDINARY)).fingerprints[name];
    const day = new Set(['2030-01-01']);
    const other = createOrdinaryLines({ '$Oratio ficta': 'Textus.' }, [
      { date: '2030-01-01', script: 'Tertius.', calls: {} },
      { date: '2030-01-02', script: 'Secundus.', calls: {} },
    ]);
    expect(read(writeYear(other)).fingerprints[name]).not.toBe(full);
    // Le texte du seul jour ôté ne change plus rien : sa définition n'est pas dans l'empreinte.
    expect(read(writeYear(other), day).fingerprints[name]).toBe(
      read(writeYear(ORDINARY), day).fingerprints[name],
    );
    expect([...read(writeYear(ORDINARY), day, day).ordinary!.masses.keys()]).toEqual(['2030-01-02|1']);
  });
});

describe('readComparedOracleManifest', () => {
  it('accepte un oracle complet du commit épinglé', () => {
    expect(readComparedOracleManifest(writeYear(), [2030], FIXTURE_COMMIT, false).cacheKey.platform).toBe(
      'test-x64',
    );
  });

  it('n’exige l’ordinaire que si une de ses clés est active', () => {
    expect(() => readComparedOracleManifest(writeYear(), [2030], FIXTURE_COMMIT, true)).toThrow(
      /ordinary-2030\.jsonl : absente[^]*--propers --ordinary/u,
    );
    expect(() => readComparedOracleManifest(writeYear(ORDINARY), [2030], FIXTURE_COMMIT, true)).not.toThrow();
  });

  it('refuse un autre commit, une année absente, un diagnostic non nul', () => {
    const oracle = writeYear();
    expect(() => readComparedOracleManifest(oracle, [2030], 'b'.repeat(40), false)).toThrow(/autre commit/u);
    expect(() => readComparedOracleManifest(oracle, [2031], FIXTURE_COMMIT, false)).toThrow(
      /horas-2031\.jsonl : absente/u,
    );
    const path = join(oracle, 'oracle-manifest.json');
    const manifest = JSON.parse(readFileSync(path, 'utf8'));
    manifest.outputs['missa-2030.jsonl'].diagnostics['warning-count'] = 1;
    writeFileSync(path, JSON.stringify(manifest));
    expect(() => readComparedOracleManifest(oracle, [2030], FIXTURE_COMMIT, false)).toThrow(
      /warning-count = 1/u,
    );
  });

  it('refuse un dossier sans manifeste', () => {
    expect(() =>
      readComparedOracleManifest(createFixturePaths().oracle, [2030], FIXTURE_COMMIT, false),
    ).toThrow(/Oracle absent/u);
  });
});

describe('contrôles annexes', () => {
  it('compte les tables de transfert, sans rien comparer', () => {
    expect(checkTransferTables(readOracleTransferTables(writeYear()))).toEqual({
      tables: 0,
      compared: 0,
      identical: 0,
    });
  });

  it('Laudes = messe 1 : mêmes commémoraisons dans le même ordre', () => {
    const office = toComparableOffice(
      createOfficeLine('2030-01-01', {
        color: 'red',
        commemorations: [{ key: '1', source: 'getcommemoratio:Sancti/01-02.txt' }],
      }),
    );
    const same = toComparableMass(
      createMassLine('2030-01-01', {
        color: 'red',
        commemorations: [{ key: '1', source: 'Sancti/01-02m1.txt', code: 2 }],
      }),
    );
    const other = toComparableMass(createMassLine('2030-01-01', { color: 'red', commemorations: [] }));
    expect(isLaudesEqualToFirstMass(office, same)).toBe(true);
    expect(isLaudesEqualToFirstMass(office, other)).toBe(false);
    expect(isLaudesEqualToFirstMass(office, undefined)).toBe(false);
  });
});
