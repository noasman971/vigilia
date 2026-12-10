// Comput : Pâques, Ier dimanche de l'Avent, lettres dominicales.
import { describe, expect, test } from 'vitest';
import {
  FIRST_SUPPORTED_YEAR,
  LAST_SUPPORTED_YEAR,
  computeDayOfWeek,
  computeDominicalLetters,
  computeEasterDate,
  computeFirstAdventSunday,
  formatCivilDate,
  isLeapYear,
  type CivilDate,
} from '../../src/index.ts';

/**
 * Pâques de 2020 à 2050, écrites en dur. Retrouvées dans l'oracle de DO (jour `Pasc0-0` de l'office,
 * sorties du 10 décembre 2026) : 31 sur 31.
 */
// prettier-ignore
const EASTER_2020_2050 = [
  '2020-04-12', '2021-04-04', '2022-04-17', '2023-04-09', '2024-03-31', '2025-04-20', '2026-04-05',
  '2027-03-28', '2028-04-16', '2029-04-01', '2030-04-21', '2031-04-13', '2032-03-28', '2033-04-17',
  '2034-04-09', '2035-03-25', '2036-04-13', '2037-04-05', '2038-04-25', '2039-04-10', '2040-04-01',
  '2041-04-21', '2042-04-06', '2043-03-29', '2044-04-17', '2045-04-09', '2046-03-25', '2047-04-14',
  '2048-04-05', '2049-04-18', '2050-04-10',
];

/** Second algorithme : algorithme « anonyme » grégorien (Meeus, Jones, Butcher). */
function computeAnonymousGregorianEaster(year: number): CivilDate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { year, month, day };
}

function listSupportedYears(): number[] {
  const count = LAST_SUPPORTED_YEAR - FIRST_SUPPORTED_YEAR + 1;
  return Array.from({ length: count }, (_, index) => FIRST_SUPPORTED_YEAR + index);
}

describe('Pâques (geteaster, Date l. 90-105)', () => {
  test('2020 à 2050, en dur', () => {
    const computed = EASTER_2020_2050.map((_, index) => formatCivilDate(computeEasterDate(2020 + index)));
    expect(computed).toEqual(EASTER_2020_2050);
  });

  test('1583 à 4099 : égale au second algorithme, un dimanche du 22 mars au 25 avril', () => {
    for (const year of listSupportedYears()) {
      const easter = computeEasterDate(year);
      expect(easter, String(year)).toEqual(computeAnonymousGregorianEaster(year));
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
});
