// Point de décision leapYearFeasts (confirmation ; CAL, TAB) : en année bissextile, le 24 février est
// doublé et S. Matthias se fête le 25. Consultée du 24 au 29 février des années bissextiles, quand la
// clé du sanctoral n'est pas la date.
import { describe, expect, it } from 'vitest';
import { computeCalendarDay, describeDecision } from '../support/calendar-day.ts';

const INPUT = {
  fixedEntries: [
    { monthDay: '02-24', file: 'Sancti/02-24' },
    { monthDay: '02-23', file: 'Sancti/02-23' },
  ],
};

describe('leapYearFeasts', () => {
  it('2024-02-25 : clé 02-24, S. Matthias', () => {
    const day = computeCalendarDay('2024-02-25', INPUT);
    expect(day.candidates.sanctoral).toMatchObject({ sanctoralKey: '02-24', file: 'Sancti/02-24' });
    expect(describeDecision(day, 'leapYearFeasts')).toEqual([
      { option: 'do', outcomes: { do: 'clé 02-24 (S. Matthias le 25 février)' }, optionsDisagree: false },
    ]);
  });

  it('2024-02-24 : jour ajouté (clé 02-29) ; 2024-02-23 et année commune : rien', () => {
    expect(computeCalendarDay('2024-02-24', INPUT).candidates.sanctoral.sanctoralKey).toBe('02-29');
    expect(describeDecision(computeCalendarDay('2024-02-23', INPUT), 'leapYearFeasts')).toEqual([]);
    const common = computeCalendarDay('2026-02-24', INPUT);
    expect(common.candidates.sanctoral).toMatchObject({ sanctoralKey: '02-24', keyDecision: null });
  });

  it('même issue sous chaque politique', () => {
    const day = computeCalendarDay('2024-02-25', INPUT, { policy: 'written-rubrics' });
    expect(day.candidates.sanctoral.sanctoralKey).toBe('02-24');
    expect(describeDecision(day, 'leapYearFeasts').map((trace) => trace.option)).toEqual(['do']);
  });
});
