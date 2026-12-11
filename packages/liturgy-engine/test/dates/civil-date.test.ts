// Jour civil : bissextiles, lecture « AAAA-MM-JJ », domaine 1583-4099, jour de la semaine et de l'année.
import { describe, expect, test } from 'vitest';
import {
  FIRST_SUPPORTED_YEAR,
  LAST_SUPPORTED_YEAR,
  computeDayOfWeek,
  computeDayOfYear,
  convertDayOfYearToDate,
  countDaysInMonth,
  countDaysInYear,
  createCivilDate,
  formatCivilDate,
  isLeapYear,
  isSupportedCivilDate,
  parseCivilDate,
  type CivilDate,
} from '../../src/index.ts';

/** Second algorithme : congruence de Zeller (grégorien), ramenée à 0 = dimanche. */
function computeZellerDayOfWeek(date: CivilDate): number {
  const month = date.month < 3 ? date.month + 12 : date.month;
  const year = date.month < 3 ? date.year - 1 : date.year;
  const century = Math.floor(year / 100);
  const yearOfCentury = year % 100;
  const saturdayBased =
    (date.day +
      Math.floor((13 * (month + 1)) / 5) +
      yearOfCentury +
      Math.floor(yearOfCentury / 4) +
      Math.floor(century / 4) +
      5 * century) %
    7;
  return (saturdayBased + 6) % 7;
}

describe('années bissextiles (leapyear, Date l. 107-120)', () => {
  test('règle grégorienne, siècles compris', () => {
    expect([1700, 1800, 1900, 2100, 2026, 2027].map(isLeapYear)).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect([1600, 2000, 2024, 2048, 4000].map(isLeapYear)).toEqual([true, true, true, true, true]);
    expect(countDaysInMonth(2024, 2)).toBe(29);
    expect(countDaysInMonth(1900, 2)).toBe(28);
    expect(countDaysInYear(2000)).toBe(366);
    expect(countDaysInYear(2100)).toBe(365);
  });
});

describe('lecture et écriture « AAAA-MM-JJ »', () => {
  test('aller et retour', () => {
    expect(parseCivilDate('2026-09-23')).toEqual({ year: 2026, month: 9, day: 23 });
    expect(formatCivilDate(parseCivilDate('1583-01-01'))).toBe('1583-01-01');
    expect(formatCivilDate({ year: 4099, month: 12, day: 31 })).toBe('4099-12-31');
  });

  test('forme refusée', () => {
    for (const text of ['2026-9-23', '26-09-23', '2026/09/23', ' 2026-09-23', '2026-09-23T00:00', '']) {
      expect(() => parseCivilDate(text), text).toThrow(RangeError);
    }
  });

  test('date inexistante ou hors du domaine refusée', () => {
    for (const text of ['2026-02-29', '2026-04-31', '2026-13-01', '2026-00-10', '2026-01-00', '1900-02-29']) {
      expect(() => parseCivilDate(text), text).toThrow(RangeError);
    }
    expect(() => parseCivilDate('1582-12-31')).toThrow(RangeError);
    expect(() => parseCivilDate('4100-01-01')).toThrow(RangeError);
    expect(parseCivilDate('2024-02-29')).toEqual({ year: 2024, month: 2, day: 29 });
    expect(isSupportedCivilDate({ year: 2026, month: 1.5, day: 1 })).toBe(false);
    expect(() => createCivilDate(2026, 2, 30)).toThrow(RangeError);
    expect(() => computeDayOfWeek({ year: 1582, month: 10, day: 15 })).toThrow(RangeError);
  });
});

describe('jour de la semaine (day_of_week, Date l. 122-146)', () => {
  test('dates connues', () => {
    expect(computeDayOfWeek({ year: 2026, month: 12, day: 10 })).toBe(4);
    expect(computeDayOfWeek({ year: 2000, month: 1, day: 1 })).toBe(6);
    expect(computeDayOfWeek({ year: 1583, month: 1, day: 1 })).toBe(6);
    expect(computeDayOfWeek({ year: 2043, month: 11, day: 1 })).toBe(0);
  });

  test('chaque jour de 1583 à 4099, contre la congruence de Zeller', () => {
    let checked = 0;
    for (let year = FIRST_SUPPORTED_YEAR; year <= LAST_SUPPORTED_YEAR; year++) {
      for (let month = 1; month <= 12; month++) {
        for (let day = 1; day <= countDaysInMonth(year, month); day++) {
          const date = { year, month, day };
          if (computeDayOfWeek(date) !== computeZellerDayOfWeek(date)) throw new Error(formatCivilDate(date));
          checked++;
        }
      }
    }
    expect(checked).toBe(919_316);
  });
});

describe('jour de l’année (date_to_ydays, ydays_to_date)', () => {
  test('aller et retour sur des années communes, bissextiles et séculaires', () => {
    for (const year of [1583, 1900, 2000, 2024, 2026, 4099]) {
      for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear++) {
        expect(computeDayOfYear(convertDayOfYearToDate(year, dayOfYear))).toBe(dayOfYear);
      }
    }
    expect(computeDayOfYear({ year: 2024, month: 3, day: 1 })).toBe(61);
    expect(computeDayOfYear({ year: 2026, month: 3, day: 1 })).toBe(60);
  });

  test('jour hors de l’année refusé', () => {
    expect(() => convertDayOfYearToDate(2026, 366)).toThrow(RangeError);
    expect(() => convertDayOfYearToDate(2026, 0)).toThrow(RangeError);
    expect(convertDayOfYearToDate(2024, 366)).toEqual({ year: 2024, month: 12, day: 31 });
  });

  test('date inexistante ou hors du domaine refusée', () => {
    expect(() => computeDayOfYear({ year: 2026, month: 2, day: 29 })).toThrow(RangeError);
    expect(() => computeDayOfYear({ year: 2026, month: 2, day: 30 })).toThrow(RangeError);
    expect(() => computeDayOfYear({ year: 2026, month: 4, day: 31 })).toThrow(RangeError);
    expect(() => computeDayOfYear({ year: 2026, month: 13, day: 1 })).toThrow(RangeError);
    expect(() => computeDayOfYear({ year: 1500, month: 3, day: 1 })).toThrow(RangeError);
    expect(computeDayOfYear({ year: 2024, month: 2, day: 29 })).toBe(60);
  });
});
