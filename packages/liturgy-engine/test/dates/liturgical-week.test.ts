// Semaines liturgiques (getweek) et clé du temporal. Valeurs attendues : sorties de l'oracle de DO
// (champ `temporal`, `liturgie:oracle` du 10 décembre 2026), notées en dur ; aucun texte liturgique.
import { describe, expect, test } from 'vitest';
import {
  computeLiturgicalWeek,
  computeTemporalKey,
  computeWeekNameAfterOccurrence,
  describeWeekDay,
  parseCivilDate,
} from '../../src/index.ts';

function keyOf(text: string, domain: 'horas' | 'missa' = 'horas'): string {
  return computeTemporalKey(parseCivilDate(text), domain);
}

describe('clé du temporal, office (oracle de DO)', () => {
  test.each([
    ['2026-01-01', 'Nat1'],
    ['2026-01-02', 'Nat2'],
    ['2026-01-10', 'Nat10'],
    ['2026-01-11', 'Epi1-0'],
    ['2026-01-13', 'Epi1-2'],
    ['2030-01-07', 'Nat7'],
    ['2030-01-12', 'Nat12'],
    ['2030-01-13', 'Epi1-0'],
    ['2026-02-01', 'Quadp1-0'],
    ['2026-02-18', 'Quadp3-3'],
    ['2026-02-22', 'Quad1-0'],
    ['2026-03-29', 'Quad6-0'],
    ['2026-04-02', 'Quad6-4'],
    ['2026-04-05', 'Pasc0-0'],
    ['2026-05-24', 'Pasc7-0'],
    ['2026-05-31', 'Pent01-0'],
    ['2026-09-23', 'Pent17-3'],
    ['2026-11-01', 'Pent23-0'],
    ['2026-11-22', 'Pent24-0'],
    ['2022-11-27', 'Adv1-0'],
    ['2023-12-03', 'Adv1-0'],
    ['2023-12-24', 'Adv4-0'],
    ['2023-12-25', 'Nat25'],
    ['2026-12-31', 'Nat31'],
    ['2024-02-24', 'Quad1-6'],
    ['2024-02-29', 'Quad2-4'],
    ['2035-03-25', 'Pasc0-0'],
    ['2038-04-25', 'Pasc0-0'],
    ['2038-06-13', 'Pasc7-0'],
    ['2038-11-14', 'Pent22-0'],
    ['2038-11-21', 'Pent24-0'],
    ['2038-11-28', 'Adv1-0'],
    ['2035-11-04', 'Epi4-0'],
    ['2035-11-11', 'Epi5-0'],
    ['2035-11-18', 'Epi6-0'],
    ['2035-11-25', 'Pent24-0'],
    ['2043-11-01', 'Epi4-0'],
    ['2043-11-03', 'Epi4-2'],
  ])('%s → %s', (date, expected) => {
    expect(keyOf(date)).toBe(expected);
  });
});

describe('messe : dimanches après l’Épiphanie reportés (PentEpi)', () => {
  test.each([
    ['2043-11-01', 'PentEpi4-0'],
    ['2043-11-03', 'PentEpi4-2'],
    ['2035-11-04', 'PentEpi4-0'],
    ['2035-11-25', 'Pent24-0'],
    ['2038-11-21', 'Pent24-0'],
    ['2026-01-02', 'Nat2'],
  ])('%s → %s', (date, expected) => {
    expect(keyOf(date, 'missa')).toBe(expected);
  });
});

describe('nom de getweek et nom du jour (hc l. 906)', () => {
  test('janvier avant le 14 : Nat sur deux chiffres pour le fichier, sans zéro pour le jour', () => {
    const date = parseCivilDate('2026-01-02');
    expect(computeLiturgicalWeek(date, 'horas')).toBe('Nat02');
    expect(computeWeekNameAfterOccurrence(date, 'horas')).toBe('Nat2');
    expect(computeLiturgicalWeek(parseCivilDate('2026-01-13'), 'horas')).toBe('Epi1');
    expect(computeWeekNameAfterOccurrence(parseCivilDate('2026-01-13'), 'horas')).toBe('Epi1');
    expect(computeLiturgicalWeek(parseCivilDate('2026-12-25'), 'horas')).toBe('Nat25');
  });

  test('describeWeekDay : forme de $tday (hc l. 141)', () => {
    expect(describeWeekDay('Nat02', 5)).toBe('Nat02');
    expect(describeWeekDay('Pent17', 3)).toBe('Pent17-3');
  });
});

/** Dimanches de la Trinité à l'Avent exclu, à l'office : nombre et noms hors de `Pent01`-`Pent22`. */
function listSundaysAfterPentecost(year: number): string[] {
  const names: string[] = [];
  for (let month = 5; month <= 12; month++) {
    for (let day = 1; day <= 31; day++) {
      const text = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      let key: string;
      try {
        key = keyOf(text);
      } catch {
        continue;
      }
      if (/^(Pent\d\d|Epi\d)-0$/.test(key)) names.push(key.slice(0, -2));
    }
  }
  return names;
}

describe('dimanches après la Pentecôte (CR n. 18 ; Date l. 67-77)', () => {
  test('nombre par année, 2020 à 2050 (oracle de DO)', () => {
    const counts = new Map<number, number>();
    for (let year = 2020; year <= 2050; year++) counts.set(year, listSundaysAfterPentecost(year).length);
    expect(counts.get(2038)).toBe(23);
    for (const year of [2035, 2046]) expect(counts.get(year)).toBe(28);
    for (const year of [2024, 2027, 2029, 2032, 2040, 2043]) expect(counts.get(year)).toBe(27);
    const others = [...counts].filter(
      ([year]) => ![2038, 2035, 2046, 2024, 2027, 2029, 2032, 2040, 2043].includes(year),
    );
    for (const [year, count] of others) expect(count >= 24 && count <= 26, String(year)).toBe(true);
  });

  test('2038 : XXIIIe omis, XXIVe le dernier ; 2035 : IIIe à VIe après l’Épiphanie reportés', () => {
    expect(listSundaysAfterPentecost(2038).slice(-2)).toEqual(['Pent22', 'Pent24']);
    expect(listSundaysAfterPentecost(2035).slice(-6)).toEqual([
      'Pent23',
      'Epi3',
      'Epi4',
      'Epi5',
      'Epi6',
      'Pent24',
    ]);
  });
});
