/** Mois du calendrier : flèches, semaines, bornes. */
import { computeDayOfWeek, parseCivilDate } from '@vigilia/liturgy-engine';
import { describe, expect, test } from 'vitest';
import {
  addMonths,
  formatMonth,
  formatMonthName,
  listMonthDates,
  listMonthWeeks,
  readMonthOf,
  readYearOf,
  selectMonthOfYear,
} from '../../../src/screens/calendar/calendar-months.ts';

test('un mois se lit au début d’une date', () => {
  expect(readMonthOf('2026-12-23')).toBe('2026-12');
  expect(readYearOf('2026-12-23')).toBe(2026);
  expect(selectMonthOfYear('2026-12', 3)).toBe('2026-03');
});

test('les noms des mois ont leurs accents', () => {
  expect(formatMonthName('2026-08')).toBe('Août');
  expect(formatMonth('2027-02')).toBe('Février 2027');
  expect(formatMonth('2026-12')).toBe('Décembre 2026');
});

describe('mois précédent, mois suivant', () => {
  test('les années passent', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(addMonths('2026-05', 0)).toBe('2026-05');
    expect(addMonths('2026-12', 12)).toBe('2027-12');
    expect(addMonths('2026-12', -24)).toBe('2024-12');
  });

  test('rien hors des années que le moteur calcule', () => {
    expect(addMonths('1583-01', -1)).toBeNull();
    expect(addMonths('4099-12', 1)).toBeNull();
    expect(addMonths('4099-11', 1)).toBe('4099-12');
    expect(addMonths('1584-05', -12)).toBe('1583-05');
    expect(addMonths('1583-05', -12)).toBeNull();
  });
});

describe('jours du mois', () => {
  test('28, 29, 30 et 31 jours', () => {
    expect(listMonthDates('2027-02')).toHaveLength(28);
    expect(listMonthDates('2028-02').at(-1)).toBe('2028-02-29');
    expect(listMonthDates('2026-11').at(-1)).toBe('2026-11-30');
    expect(listMonthDates('2026-12')[0]).toBe('2026-12-01');
    expect(listMonthDates('2026-12').at(-1)).toBe('2026-12-31');
  });

  test('décembre 2026 : cinq semaines, un mardi pour commencer', () => {
    const weeks = listMonthWeeks('2026-12');
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([
      null,
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(weeks[4]).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null, null]);
  });

  test('quatre semaines pleines, ou six semaines', () => {
    expect(listMonthWeeks('2027-02')).toHaveLength(4);
    expect(listMonthWeeks('2026-08')).toHaveLength(6);
  });

  test('de 2020 à 2050, chaque jour est une fois dans sa colonne', () => {
    for (
      let month: string | null = '2020-01';
      month !== null && month <= '2050-12';
      month = addMonths(month, 1)
    ) {
      const weeks = listMonthWeeks(month);
      expect(weeks.every((week) => week.length === 7)).toBe(true);
      expect(weeks.flat().filter((date) => date !== null)).toEqual(listMonthDates(month));
      // Lundi (1) en première colonne, dimanche (0) en dernière.
      const columns = weeks.flatMap((week) =>
        week.map(
          (date, column) => date === null || computeDayOfWeek(parseCivilDate(date)) === (column + 1) % 7,
        ),
      );
      expect(columns).not.toContain(false);
    }
  });
});
