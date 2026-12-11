// Point de décision vigilsOmitted (confirmation ; CR n. 33) : tables (T5, 23 juin et 14 août un
// dimanche, lot P09) et branche c3 de l'occurrence (28 juin et 9 août un dimanche, lot P10).
import { describe, expect, it } from 'vitest';
import { computeCalendarDay, describeDecision } from '../support/calendar-day.ts';
import { computeTestDay, describeDayDecision, officeHeaders } from '../support/liturgical-day.ts';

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

  it('vigile ôtée par T14 (X/X), vigile du 28 juin un dimanche (branche c3) : pas consultée par les tables', () => {
    expect(describeDecision(computeCalendarDay('2022-06-23', INPUT), 'vigilsOmitted')).toEqual([]);
    const june28 = computeCalendarDay('2026-06-28', INPUT);
    expect(june28.candidates.sanctoral.file).toBe('Sancti/06-28');
    expect(june28.decisions).toEqual([]);
  });

  it('branche c3 (2026-06-28) : vigile un dimanche ôtée par l’occurrence, confirmation consultée', () => {
    const headers = [
      ...officeHeaders('Tempora/Pent05-0', 'Dominica V;;Semiduplex;;5'),
      ...officeHeaders('Sancti/06-28', 'In Vigilia Ss. Petri et Pauli;;Duplex II classis;;5'),
    ];
    const day = computeTestDay('2026-06-28', { ...INPUT, headers });
    expect(day.day.occurrence.state.sanctoral.file).toBeNull();
    expect(day.day.precedence.winnerFile).toBe('Tempora/Pent05-0');
    expect(describeDayDecision(day, 'vigilsOmitted')).toEqual([
      { option: 'do', outcomes: { do: 'Sancti/06-28 ôtée' }, optionsDisagree: false },
    ]);
    expect(
      day.steps.find((step) => step.ruleId === 'occurrence.c3-vigil-on-sunday')?.decision?.decisionId,
    ).toBe('vigilsOmitted');
  });
});
