import { expect, test } from 'vitest';
import { chooseDayGravure, nameDayCard } from '../../../src/screens/today/day-picture.ts';

const day = (title: string, period: 'advent' | 'lent' | 'after-pentecost', dayOfWeek: 0 | 3 = 3) => ({
  title,
  period,
  dayOfWeek,
});

test('une fête a sa gravure, ou celle de tous les saints', () => {
  expect(chooseDayGravure(day('S. Stephani Protomartyris', 'advent'))).toBe('etienne');
  expect(chooseDayGravure(day('S. Ambrosii Episcopi', 'advent'))).toBe('f-toussaint');
});

test('un dimanche, une férie, un samedi ont la gravure de leur temps', () => {
  expect(chooseDayGravure(day('Feria Quarta infra Hebdomadam', 'lent'))).toBe('careme');
  expect(chooseDayGravure(day('Dominica VIII Post Pentecosten', 'after-pentecost', 0))).toBe('trinite');
  expect(chooseDayGravure(day('Sabbato infra Hebdomadam', 'after-pentecost'))).toBe('trinite');
});

test('la carte dit ce que le jour est', () => {
  expect(nameDayCard(day('S. Stephani Protomartyris', 'advent'))).toBe('La fête du jour');
  expect(nameDayCard(day('Dominica IV Adventus', 'advent', 0))).toBe('Le dimanche');
  expect(nameDayCard(day('Feria Quarta infra Hebdomadam', 'lent'))).toBe('Le jour liturgique');
});
