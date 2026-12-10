// Semaines des mois d'août à novembre (monthday, 1960) et Quatre-Temps de septembre. Valeurs de DO :
// titres de l'oracle (« IV. Octobris »…), `liturgie:oracle` du 10 décembre 2026 ; aucun texte. Seconde
// lecture (décision `monthWeeksOctoberNovember`, phase 5) : CR n. 19 et 225 à la lettre (à vérifier).
import { describe, expect, test } from 'vitest';
import {
  FIRST_SUPPORTED_YEAR,
  LAST_SUPPORTED_YEAR,
  computeDayOfWeek,
  computeMonthWeek,
  countDaysInMonth,
  parseCivilDate,
  type MonthWeekReading,
} from '../../src/index.ts';

function monthWeekOf(text: string, reading: MonthWeekReading = 'do'): string | null {
  return computeMonthWeek(parseCivilDate(text), reading);
}

describe('computeMonthWeek, lecture « do » (monthday, Date l. 192-250)', () => {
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

  test('novembre à quatre dimanches avant l’Avent : comptée depuis l’Avent, la IIe disparaît (2026, 2035)', () => {
    expect(monthWeekOf('2026-11-01')).toBe('111-0');
    expect(monthWeekOf('2026-11-08')).toBe('113-0');
    expect(monthWeekOf('2026-11-15')).toBe('114-0');
    expect(monthWeekOf('2026-11-22')).toBe('115-0');
    expect(monthWeekOf('2035-11-04')).toBe('111-0');
    expect(monthWeekOf('2035-11-11')).toBe('113-0');
  });

  test('novembre à trois dimanches avant l’Avent : la Ire et la IIe disparaissent (2022)', () => {
    expect(monthWeekOf('2022-11-05')).toBe('105-6');
    expect(monthWeekOf('2022-11-06')).toBe('113-0');
    expect(monthWeekOf('2022-11-13')).toBe('114-0');
    expect(monthWeekOf('2022-11-20')).toBe('115-0');
    expect(monthWeekOf('2022-11-26')).toBe('115-6');
    expect(monthWeekOf('2022-11-27')).toBeNull();
  });

  test('1583 à 4099 : 093-3 est le mercredi du 18 au 24 septembre, et lui seul', () => {
    for (let year = FIRST_SUPPORTED_YEAR; year <= LAST_SUPPORTED_YEAR; year++) {
      const wednesdays: number[] = [];
      for (let day = 1; day <= 30; day++) {
        if (computeMonthWeek({ year, month: 9, day }, 'do') === '093-3') wednesdays.push(day);
      }
      expect(wednesdays.length, String(year)).toBe(1);
      const [day] = wednesdays as [number];
      expect(computeDayOfWeek({ year, month: 9, day }), String(year)).toBe(3);
      expect(day >= 18 && day <= 24, `${year}-09-${day}`).toBe(true);
    }
  });
});

describe('computeMonthWeek, lecture « last-weeks-omitted » (CR n. 19 et 225, à vérifier)', () => {
  test('octobre 2026 : semaines I à IV, la Ve omise', () => {
    expect(monthWeekOf('2026-10-18', 'last-weeks-omitted')).toBe('103-0');
    expect(monthWeekOf('2026-10-25', 'last-weeks-omitted')).toBe('104-0');
    expect(monthWeekOf('2026-10-31', 'last-weeks-omitted')).toBe('104-6');
  });

  test('novembre : semaines comptées depuis le premier dimanche, les dernières omises (2022, 2026)', () => {
    expect(monthWeekOf('2022-11-06', 'last-weeks-omitted')).toBe('111-0');
    expect(monthWeekOf('2022-11-20', 'last-weeks-omitted')).toBe('113-0');
    expect(monthWeekOf('2022-11-27', 'last-weeks-omitted')).toBeNull();
    expect(monthWeekOf('2026-11-08', 'last-weeks-omitted')).toBe('112-0');
    expect(monthWeekOf('2026-11-22', 'last-weeks-omitted')).toBe('114-0');
  });

  test('2020-2050 : les deux lectures divergent sur 889 jours, des mois liturgiques d’octobre et de novembre', () => {
    const differingMonths = new Map<string, number>();
    for (let year = 2020; year <= 2050; year++) {
      for (let month = 7; month <= 12; month++) {
        for (let day = 1; day <= countDaysInMonth(year, month); day++) {
          const date = { year, month, day };
          const doWeek = computeMonthWeek(date, 'do');
          if (doWeek === computeMonthWeek(date, 'last-weeks-omitted')) continue;
          const liturgicalMonth = doWeek?.slice(0, 2) ?? 'null';
          differingMonths.set(liturgicalMonth, (differingMonths.get(liturgicalMonth) ?? 0) + 1);
        }
      }
    }
    expect(Object.fromEntries(differingMonths)).toEqual({ '10': 238, '11': 651 });
  });
});
