// Comput : Pâques, Ier dimanche de l'Avent, lettres dominicales.
import { describe, expect, test } from 'vitest';
import {
  FIRST_SUPPORTED_YEAR,
  LAST_SUPPORTED_YEAR,
  computeDayOfWeek,
  computeDayOfYear,
  computeDominicalLetters,
  computeEasterDate,
  computeFirstAdventSunday,
  computeSanctoralKey,
  formatCivilDate,
  isLeapYear,
  type CivilDate,
} from '../../src/index.ts';

/**
 * Pâques de 2020 à 2050, écrites en dur. Retrouvées dans l'oracle de DO (jour `Pasc0-0` de l'office,
 * sorties du 10 décembre 2026) : 31 sur 31. De 1583 à 4099, l'égalité avec `geteaster` de DO a été
 * vérifiée par un script jetable (`docs/fidelite.md`) : aucune formule de DO n'est gardée ici.
 */
// prettier-ignore
const EASTER_2020_2050 = [
  '2020-04-12', '2021-04-04', '2022-04-17', '2023-04-09', '2024-03-31', '2025-04-20', '2026-04-05',
  '2027-03-28', '2028-04-16', '2029-04-01', '2030-04-21', '2031-04-13', '2032-03-28', '2033-04-17',
  '2034-04-09', '2035-03-25', '2036-04-13', '2037-04-05', '2038-04-25', '2039-04-10', '2040-04-01',
  '2041-04-21', '2042-04-06', '2043-03-29', '2044-04-17', '2045-04-09', '2046-03-25', '2047-04-14',
  '2048-04-05', '2049-04-18', '2050-04-10',
];

/**
 * Second algorithme, indépendant du premier (algorithme « anonyme » du moteur) : formule de Gauss
 * avec la correction de Lichtenberg (1997). Noms de la formule publiée.
 */
function computeGaussEaster(year: number): CivilDate {
  const k = Math.floor(year / 100);
  const m = 15 + Math.floor((3 * k + 3) / 4) - Math.floor((8 * k + 13) / 25);
  const s = 2 - Math.floor((3 * k + 3) / 4);
  const a = year % 19;
  const d = (19 * a + m) % 30;
  const r = Math.floor((d + Math.floor(a / 11)) / 29);
  const og = 21 + d - r;
  const sz = 7 - ((year + Math.floor(year / 4) + s) % 7);
  const oe = 7 - ((og - sz) % 7);
  const os = og + oe;
  return os > 31 ? { year, month: 4, day: os - 31 } : { year, month: 3, day: os };
}

function listSupportedYears(): number[] {
  const count = LAST_SUPPORTED_YEAR - FIRST_SUPPORTED_YEAR + 1;
  return Array.from({ length: count }, (_, index) => FIRST_SUPPORTED_YEAR + index);
}

describe('Pâques (algorithme « anonyme » ; DO : geteaster, Date l. 90-105, oracle seulement)', () => {
  test('2020 à 2050, en dur', () => {
    const computed = EASTER_2020_2050.map((_, index) => formatCivilDate(computeEasterDate(2020 + index)));
    expect(computed).toEqual(EASTER_2020_2050);
  });

  test('1583 à 4099 : égale au second algorithme (Gauss), un dimanche du 22 mars au 25 avril', () => {
    for (const year of listSupportedYears()) {
      const easter = computeEasterDate(year);
      expect(easter, String(year)).toEqual(computeGaussEaster(year));
      expect(computeDayOfWeek(easter), String(year)).toBe(0);
      const monthDay = easter.month * 100 + easter.day;
      expect(monthDay >= 322 && monthDay <= 425, String(year)).toBe(true);
    }
  });

  test('cas limites de 2020-2050 (ADR 0008, section 10.3)', () => {
    expect(formatCivilDate(computeEasterDate(2035))).toBe('2035-03-25');
    expect(formatCivilDate(computeEasterDate(2046))).toBe('2046-03-25');
    expect(formatCivilDate(computeEasterDate(2038))).toBe('2038-04-25');
    expect(formatCivilDate(computeEasterDate(2024))).toBe('2024-03-31');
  });

  test('année hors du domaine refusée', () => {
    expect(() => computeEasterDate(1582)).toThrow(RangeError);
    expect(() => computeEasterDate(4100)).toThrow(RangeError);
  });
});

describe('Ier dimanche de l’Avent (getadvent, Date l. 80-88 ; CR n. 20)', () => {
  test('1583 à 4099 : le dimanche le plus proche du 30 novembre', () => {
    for (const year of listSupportedYears()) {
      const advent = computeFirstAdventSunday(year);
      expect(computeDayOfWeek(advent), String(year)).toBe(0);
      const distance = advent.month === 11 ? 30 - advent.day : advent.day;
      expect(distance >= 0 && distance <= 3, formatCivilDate(advent)).toBe(true);
    }
  });

  test('du 27 novembre (2022) au 3 décembre (2023)', () => {
    expect(formatCivilDate(computeFirstAdventSunday(2022))).toBe('2022-11-27');
    expect(formatCivilDate(computeFirstAdventSunday(2023))).toBe('2023-12-03');
    expect(formatCivilDate(computeFirstAdventSunday(2026))).toBe('2026-11-29');
  });
});

describe('lettres dominicales (load_transfers, Dir l. 140-161)', () => {
  test('exemples : 2026 D ; 2024 GF ; 2000 BA', () => {
    expect(computeDominicalLetters(2026)).toEqual({ beforeLeapDay: 'D', afterLeapDay: 'D' });
    expect(computeDominicalLetters(2024)).toEqual({ beforeLeapDay: 'G', afterLeapDay: 'F' });
    expect(computeDominicalLetters(2000)).toEqual({ beforeLeapDay: 'B', afterLeapDay: 'A' });
  });

  test('1583 à 4099 : lettre du premier dimanche de janvier ; la seconde recule en année bissextile', () => {
    const letters = 'ABCDEFG';
    for (const year of listSupportedYears()) {
      const januaryIndex = (7 - computeDayOfWeek({ year, month: 1, day: 1 })) % 7;
      const afterIndex = isLeapYear(year) ? (januaryIndex + 6) % 7 : januaryIndex;
      expect(computeDominicalLetters(year), String(year)).toEqual({
        beforeLeapDay: letters[januaryIndex],
        afterLeapDay: letters[afterIndex],
      });
    }
  });

  test('2024 : la seconde lettre vaut à partir de S. Matthias (dimanche 25 février, clé 02-24)', () => {
    // Lettre d'une clé du sanctoral : rang du jour dans une année commune (A le 1er janvier).
    const letterOfKey = (key: string) => {
      const [month, day] = key.split('-').map(Number) as [number, number];
      return 'ABCDEFG'[(computeDayOfYear({ year: 2023, month, day }) - 1) % 7];
    };
    const letters = computeDominicalLetters(2024);
    expect(computeDayOfWeek({ year: 2024, month: 2, day: 18 })).toBe(0);
    expect(letterOfKey(computeSanctoralKey({ year: 2024, month: 2, day: 18 }))).toBe(letters.beforeLeapDay);
    expect(computeDayOfWeek({ year: 2024, month: 2, day: 25 })).toBe(0);
    expect(computeSanctoralKey({ year: 2024, month: 2, day: 25 })).toBe('02-24');
    expect(letterOfKey('02-24')).toBe(letters.afterLeapDay);
  });
});
