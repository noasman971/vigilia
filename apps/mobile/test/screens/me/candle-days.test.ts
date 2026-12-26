import { describe, expect, test } from 'vitest';
import {
  countDaysInARow,
  listMonthWeeksOf,
  listWeekOf,
  nameMonthOf,
} from '../../../src/screens/me/candle-days.ts';

const TODAY = '2026-12-26';

describe('countDaysInARow', () => {
  const count = (...days: string[]) => countDaysInARow(new Set(days), TODAY);

  test('compte les jours qui se suivent, aujourd’hui compris', () => {
    expect(count('2026-12-24', '2026-12-25', TODAY)).toBe(3);
    expect(count('2026-12-23', '2026-12-25', TODAY)).toBe(2);
  });

  test('aujourd’hui pas encore allumé : hier compte toujours', () => {
    expect(count('2026-12-24', '2026-12-25')).toBe(2);
    expect(count('2026-12-23', '2026-12-24')).toBe(0);
    expect(count()).toBe(0);
  });

  test('passe d’une année à l’autre', () => {
    expect(countDaysInARow(new Set(['2026-12-31', '2027-01-01']), '2027-01-01')).toBe(2);
  });
});

test('la semaine va du lundi au dimanche', () => {
  const week = [
    ...['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', TODAY, '2026-12-27'],
  ];
  expect(listWeekOf(TODAY)).toEqual(week);
  expect(listWeekOf('2026-12-27')).toEqual(week);
  expect(listWeekOf('2026-12-21')).toEqual(week);
});

test('le mois a tous ses jours, chacun sous sa lettre', () => {
  const weeks = listMonthWeeksOf(TODAY);
  expect(weeks.every((week) => week.length === 7)).toBe(true);
  // Le 1er décembre 2026 est un mardi.
  expect(weeks[0]).toEqual([
    null,
    ...['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'],
  ]);
  expect(weeks.flat().filter((date) => date !== null)).toHaveLength(31);
  expect(weeks.at(-1)?.slice(3)).toEqual(['2026-12-31', null, null, null]);
  expect(nameMonthOf(TODAY)).toBe('Décembre 2026');
});
