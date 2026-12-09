// Format des lignes de l'oracle (schéma 1), avec des lignes factices : ni Perl ni texte liturgique.
import { describe, expect, test } from 'vitest';
import { describeOracleUnit, parseOracleLine, parseTransferTables } from '../../src/liturgy/oracle-line.ts';
import { createMassLine, createOfficeLine, createProperLine, toCanonicalJson } from './oracle-fixtures.ts';

describe('parseOracleLine', () => {
  test('une ligne de chaque sortie est acceptée telle quelle', () => {
    const office = createOfficeLine('2026-10-07');
    const mass = createMassLine('2026-10-07', { massNumber: 2, massCount: 3, massChoice: '2' });
    const proper = createProperLine('2026-10-07');
    expect(parseOracleLine(toCanonicalJson(office), 'horas')).toEqual(office);
    expect(parseOracleLine(toCanonicalJson(mass), 'missa')).toEqual(mass);
    expect(parseOracleLine(toCanonicalJson(proper), 'propers')).toEqual(proper);
  });

  test('valeurs nulles admises : rang, titre, préface, renvoi, dernier Évangile, texte', () => {
    const mass = createMassLine('2026-11-02', {
      rank: null,
      title: null,
      preface: null,
      dismissal: null,
      lastGospel: null,
    });
    expect(parseOracleLine(toCanonicalJson(mass), 'missa')).toEqual(mass);
    const proper = createProperLine('2026-11-02', { text: null });
    expect(parseOracleLine(toCanonicalJson(proper), 'propers')).toEqual(proper);
  });

  test('un champ de trop, un champ manquant ou un autre schéma : refusé, sans citer la ligne', () => {
    const extra = { ...createOfficeLine('2026-01-01'), unexpected: 1 };
    expect(() => parseOracleLine(JSON.stringify(extra), 'horas')).toThrow(/invalide/u);
    const missing: Record<string, unknown> = { ...createOfficeLine('2026-01-01') };
    delete missing.winner;
    expect(() => parseOracleLine(JSON.stringify(missing), 'horas')).toThrow(/winner/u);
    const other = { ...createOfficeLine('2026-01-01'), schema: 2 };
    expect(() => parseOracleLine(JSON.stringify(other), 'horas')).toThrow(/schema/u);
  });

  test('une ligne de la messe lue comme une ligne de l’office : refusée', () => {
    expect(() => parseOracleLine(toCanonicalJson(createMassLine('2026-01-01')), 'horas')).toThrow(
      /invalide/u,
    );
  });

  test('renvoi inconnu, section inconnue, date mal formée : refusés', () => {
    const dismissal = { ...createMassLine('2026-01-01'), dismissal: 'vade' };
    expect(() => parseOracleLine(JSON.stringify(dismissal), 'missa')).toThrow(/dismissal/u);
    const section = { ...createProperLine('2026-01-01'), section: 'Sequentia' };
    expect(() => parseOracleLine(JSON.stringify(section), 'propers')).toThrow(/section/u);
    const date = { ...createOfficeLine('2026-01-01'), date: '1-1-2026' };
    expect(() => parseOracleLine(JSON.stringify(date), 'horas')).toThrow(/date/u);
  });

  test('JSON illisible : message sans le contenu de la ligne', () => {
    expect(() => parseOracleLine('{"date": "Textus', 'horas')).toThrow(
      /^Ligne de l'oracle \(horas\) : JSON illisible\.$/u,
    );
  });
});

describe('describeOracleUnit', () => {
  test('office sans messe ; messe et propres avec le numéro de la messe', () => {
    expect(describeOracleUnit({ date: '2026-01-01', massNumber: null }, 'horas')).toBe('2026-01-01|horas');
    expect(describeOracleUnit({ date: '2026-11-02', massNumber: 3 }, 'missa')).toBe('2026-11-02|missa:3');
    expect(describeOracleUnit(createProperLine('2026-11-02'), 'propers')).toBe('2026-11-02|propers:1');
  });
});

describe('parseTransferTables', () => {
  const tables = {
    schema: 1,
    version: 'Rubrics 1960 - 1960',
    type: 'Transfer',
    tables: [{ easter: '03-22', isLeapYear: false, sampleYear: 1598, entries: { '99-01': '99-02' } }],
  };

  test('la sortie de transfer-tables.pl est acceptée', () => {
    expect(parseTransferTables(JSON.stringify(tables))).toEqual(tables);
  });

  test('date de Pâques mal formée, champ manquant : refusés', () => {
    const easter = { ...tables, tables: [{ ...tables.tables[0], easter: '322' }] };
    expect(() => parseTransferTables(JSON.stringify(easter))).toThrow(/easter/u);
    const missing: Record<string, unknown> = { ...tables };
    delete missing.type;
    expect(() => parseTransferTables(JSON.stringify(missing))).toThrow(/type/u);
    expect(() => parseTransferTables('{')).toThrow(/JSON illisible/u);
  });
});
