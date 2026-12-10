// Point de décision transferArrivalDayCommemorations (confirmation ; CR n. 108, 111a) : le jour où arrive
// une fête transférée (T11 à T16), le calendrier de ce jour est effacé (hc l. 222-225).
import { describe, expect, it } from 'vitest';
import { computeCalendarDay, describeDecision } from '../support/calendar-day.ts';
import { rankHeaders } from '../support/calendar-data.ts';

const INPUT = {
  fixedEntries: [
    { monthDay: '04-02', file: 'Sancti/04-02' },
    { monthDay: '06-23', file: 'Sancti/06-23' },
  ],
  headers: [
    ...rankHeaders('Sancti/03-25', 'Titulus;;Duplex I classis;;6.5'),
    ...rankHeaders('Sancti/04-02', 'Titulus;;Duplex;;3'),
  ],
};

describe('transferArrivalDayCommemorations', () => {
  it('2035-04-02 : l’Annonciation arrive, le saint du jour n’est pas commémoré', () => {
    const day = computeCalendarDay('2035-04-02', INPUT);
    expect(day.candidates.sanctoral).toMatchObject({ file: 'Sancti/03-25', commemorations: [] });
    expect(describeDecision(day, 'transferArrivalDayCommemorations')).toEqual([
      { option: 'do', outcomes: { do: 'effacées : Sancti/04-02' }, optionsDisagree: false },
    ]);
    expect(day.steps.map((step) => step.ruleId)).toContain('transfer.arrival-day-commemorations');
  });

  it('jour d’arrivée sans calendrier, vigile ôtée (X/X) : décision non consultée', () => {
    expect(
      describeDecision(computeCalendarDay('2035-04-03', INPUT), 'transferArrivalDayCommemorations'),
    ).toEqual([]);
    expect(
      describeDecision(computeCalendarDay('2022-06-23', INPUT), 'transferArrivalDayCommemorations'),
    ).toEqual([]);
  });

  it('même issue sous chaque politique', () => {
    const day = computeCalendarDay('2035-04-02', INPUT, { policy: 'current' });
    expect(day.candidates.sanctoral.commemorations).toEqual([]);
  });
});
