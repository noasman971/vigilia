import { computeDayOfWeek, parseCivilDate } from '@vigilia/liturgy-engine';
import { describe, expect, test } from 'vitest';
import { listCardWeeks, moveCard } from '../../../src/screens/today/card-dates.ts';

const TODAY = '2026-12-26';

describe('listCardWeeks', () => {
  test('la semaine du jour choisi, du dimanche au samedi', () => {
    expect(listCardWeeks({ view: 'week', chosenDate: TODAY })).toEqual([
      ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', TODAY],
    ]);
  });

  test('un mois entier, en semaines de sept jours qui se suivent', () => {
    for (const chosenDate of ['2026-02-14', '2026-08-15', '2026-12-26', '2028-02-29']) {
      const weeks = listCardWeeks({ view: 'month', chosenDate });
      const dates = weeks.flat();
      expect(weeks.every((week) => week.length === 7)).toBe(true);
      expect(weeks.every(([sunday]) => computeDayOfWeek(parseCivilDate(sunday!)) === 0)).toBe(true);
      expect(new Set(dates).size).toBe(dates.length);
      expect(dates.toSorted()).toEqual(dates);
      const month = chosenDate.slice(0, 7);
      const last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
      expect(dates.filter((date) => date.startsWith(month))).toHaveLength(last);
      // Aucune semaine sans un jour du mois.
      expect(weeks.every((week) => week.some((date) => date.startsWith(month)))).toBe(true);
    }
    // Février 2026 commence un dimanche et a 28 jours : quatre semaines justes.
    expect(listCardWeeks({ view: 'month', chosenDate: '2026-02-14' })).toHaveLength(4);
  });
});

describe('moveCard', () => {
  test('la semaine d’à côté garde le jour de la semaine', () => {
    const state = { view: 'week', chosenDate: TODAY } as const;
    expect(moveCard(state, 1, TODAY).chosenDate).toBe('2027-01-02');
    expect(moveCard(state, -1, TODAY).chosenDate).toBe('2026-12-19');
  });

  test('le mois d’à côté s’ouvre sur son premier jour, ou sur aujourd’hui', () => {
    const next = moveCard({ view: 'month', chosenDate: TODAY }, 1, TODAY);
    expect(next).toEqual({ view: 'month', chosenDate: '2027-01-01' });
    expect(moveCard(next, -1, TODAY).chosenDate).toBe(TODAY);
  });

  test('s’arrête au bout du calendrier', () => {
    const last = { view: 'month', chosenDate: '4099-12-31' } as const;
    expect(moveCard(last, 1, TODAY)).toEqual(last);
  });
});
