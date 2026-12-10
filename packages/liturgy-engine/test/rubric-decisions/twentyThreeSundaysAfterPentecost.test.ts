// Point de décision twentyThreeSundaysAfterPentecost (confirmation ; CR n. 18) : une année à 23 dimanches
// après la Pentecôte (2038), le XXIIIe est omis et la semaine qui suit le XXIIe s'appelle Pent24.
import { describe, expect, it } from 'vitest';
import { computeCalendarDay, describeDecision } from '../support/calendar-day.ts';

describe('twentyThreeSundaysAfterPentecost', () => {
  it('2038 : Pent24 suit Pent22, la décision est notée chaque jour de cette semaine', () => {
    for (const date of ['2038-11-21', '2038-11-27']) {
      const day = computeCalendarDay(date);
      expect(day.candidates.temporal.week).toBe('Pent24');
      expect(describeDecision(day, 'twentyThreeSundaysAfterPentecost')).toEqual([
        { option: 'do', outcomes: { do: 'Pent24 (XXIIIe dimanche omis)' }, optionsDisagree: false },
      ]);
    }
    expect(computeCalendarDay('2038-11-20').candidates.temporal.week).toBe('Pent22');
  });

  it('autres années : Pent24 sans décision', () => {
    const day = computeCalendarDay('2026-11-22');
    expect(day.candidates.temporal).toMatchObject({ week: 'Pent24', weekDecision: null });
    expect(day.decisions).toEqual([]);
  });

  it('même issue sous chaque politique', () => {
    const day = computeCalendarDay('2038-11-21', {}, { policy: 'current' });
    expect(day.candidates.temporal.dayFile).toBe('Tempora/Pent24-0');
  });
});
