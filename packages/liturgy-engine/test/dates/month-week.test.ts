// Semaines des mois d'août à novembre (monthday, 1960) et Quatre-Temps de septembre. Valeurs de DO :
// titres de l'oracle (« IV. Octobris »…), `liturgie:oracle` du 10 décembre 2026 ; aucun texte.
import { describe, expect, test } from 'vitest';
import {
  FIRST_SUPPORTED_YEAR,
  LAST_SUPPORTED_YEAR,
  computeDayOfWeek,
  computeMonthWeek,
  parseCivilDate,
} from '../../src/index.ts';

function monthWeekOf(text: string): string | null {
  return computeMonthWeek(parseCivilDate(text));
}

describe('computeMonthWeek (monthday, Date l. 192-250)', () => {
  test('rien avant le premier dimanche d’août, ni à partir de l’Avent', () => {
    expect(monthWeekOf('2026-06-30')).toBeNull();
    expect(monthWeekOf('2026-07-31')).toBeNull();
    expect(monthWeekOf('2026-08-01')).toBeNull();
    expect(monthWeekOf('2026-08-02')).toBe('081-0');
    expect(monthWeekOf('2026-11-28')).toBe('115-6');
    expect(monthWeekOf('2026-11-29')).toBeNull();
    expect(monthWeekOf('2026-12-31')).toBeNull();
    expect(monthWeekOf('2026-01-15')).toBeNull();
  });

  test('Quatre-Temps de septembre 2026 : 093-3, 093-5, 093-6', () => {
    expect(monthWeekOf('2026-09-20')).toBe('093-0');
    expect(monthWeekOf('2026-09-23')).toBe('093-3');
    expect(monthWeekOf('2026-09-25')).toBe('093-5');
    expect(monthWeekOf('2026-09-26')).toBe('093-6');
  });

  test('octobre 2026 (premier dimanche le 4) : la IIIe semaine disparaît', () => {
    expect(monthWeekOf('2026-10-04')).toBe('101-0');
    expect(monthWeekOf('2026-10-11')).toBe('102-0');
    expect(monthWeekOf('2026-10-18')).toBe('104-0');
    expect(monthWeekOf('2026-10-25')).toBe('105-0');
  });

  test('octobre 2025 (premier dimanche le 5) et 2028 (le 1er)', () => {
    expect(monthWeekOf('2025-10-19')).toBe('104-0');
    expect(monthWeekOf('2028-10-15')).toBe('103-0');
  });

  test('novembre : comptée depuis l’Avent, la IIe semaine disparaît (2026, 2035)', () => {
    expect(monthWeekOf('2026-11-01')).toBe('111-0');
    expect(monthWeekOf('2026-11-08')).toBe('113-0');
    expect(monthWeekOf('2026-11-15')).toBe('114-0');
    expect(monthWeekOf('2026-11-22')).toBe('115-0');
    expect(monthWeekOf('2035-11-04')).toBe('111-0');
    expect(monthWeekOf('2035-11-11')).toBe('113-0');
  });

  test('1583 à 4099 : 093-3 est le mercredi du 18 au 24 septembre, et lui seul', () => {
    for (let year = FIRST_SUPPORTED_YEAR; year <= LAST_SUPPORTED_YEAR; year++) {
      const wednesdays: number[] = [];
      for (let day = 1; day <= 30; day++) {
        if (computeMonthWeek({ year, month: 9, day }) === '093-3') wednesdays.push(day);
      }
      expect(wednesdays.length, String(year)).toBe(1);
      const [day] = wednesdays as [number];
      expect(computeDayOfWeek({ year, month: 9, day }), String(year)).toBe(3);
      expect(day >= 18 && day <= 24, `${year}-09-${day}`).toBe(true);
    }
  });
});
