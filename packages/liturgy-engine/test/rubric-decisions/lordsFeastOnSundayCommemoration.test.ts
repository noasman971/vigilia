// Point de décision lordsFeastOnSundayCommemoration (confirmation, question ouverte ; CR n. 16a, 111b) :
// fête du Seigneur de IIe classe un dimanche (6 août, 9 novembre), sa commémoraison de IIIe classe
// tombe (T7). Seule l'option de DO existe ; son issue est figée ici.
import { describe, expect, it } from 'vitest';
import { computeCalendarDay, describeDecision } from '../support/calendar-day.ts';

const INPUT = {
  fixedEntries: [
    { monthDay: '08-06', file: 'Sancti/08-06' },
    { monthDay: '08-06', file: 'Sancti/08-06c' },
  ],
};

describe('lordsFeastOnSundayCommemoration', () => {
  it('2023-08-06, un dimanche : la fête sans sa commémoraison', () => {
    const day = computeCalendarDay('2023-08-06', INPUT);
    expect(day.candidates.sanctoral).toMatchObject({
      file: 'Sancti/08-06',
      commemorations: [],
      isFromTransfer: true,
    });
    expect(describeDecision(day, 'lordsFeastOnSundayCommemoration')).toEqual([
      { option: 'do', outcomes: { do: '08-06=08-06' }, optionsDisagree: false },
    ]);
  });

  it('un autre jour de la semaine : la commémoraison reste', () => {
    const day = computeCalendarDay('2024-08-06', INPUT);
    expect(day.candidates.sanctoral).toMatchObject({
      file: 'Sancti/08-06',
      commemorations: ['Sancti/08-06c'],
    });
    expect(day.decisions).toEqual([]);
  });
});
