// Point de décision vigilsOmitted (confirmation ; CR n. 33), part des tables (T5 : 23 juin et 14 août un
// dimanche). La branche c3 de l'occurrence (28 juin, 9 août) est au lot P10.
import { describe, expect, it } from 'vitest';
import { computeCalendarDay, describeDecision } from '../support/calendar-day.ts';

const INPUT = {
  fixedEntries: [
    { monthDay: '06-23', file: 'Sancti/06-23' },
    { monthDay: '06-28', file: 'Sancti/06-28' },
  ],
};

describe('vigilsOmitted', () => {
  it('2024-06-23, un dimanche : vigile ôtée (X-X)', () => {
    const day = computeCalendarDay('2024-06-23', INPUT);
    expect(day.candidates.sanctoral).toMatchObject({ file: 'Sancti/X-X', office: null });
    expect(describeDecision(day, 'vigilsOmitted')).toEqual([
      { option: 'do', outcomes: { do: '06-23=X-X' }, optionsDisagree: false },
    ]);
  });

  it('vigile ôtée par T14 (X/X), vigile du 28 juin un dimanche (branche c3) : pas consultée ici', () => {
    expect(describeDecision(computeCalendarDay('2022-06-23', INPUT), 'vigilsOmitted')).toEqual([]);
    const june28 = computeCalendarDay('2026-06-28', INPUT);
    expect(june28.candidates.sanctoral.file).toBe('Sancti/06-28');
    expect(june28.decisions).toEqual([]);
  });
});
