// Point de décision purificationOnPreLentSunday (confirmation ; CR n. 16a) : la Purification un dimanche
// de la Septuagésime à la Quinquagésime est gardée (02-02-quadp, T10).
import { describe, expect, it } from 'vitest';
import { computeCalendarDay, describeDecision } from '../support/calendar-day.ts';

const INPUT = { fixedEntries: [{ monthDay: '02-02', file: 'Sancti/02-02' }] };

describe('purificationOnPreLentSunday', () => {
  it('2042-02-02, dimanche de la Septuagésime : 02-02-quadp', () => {
    const day = computeCalendarDay('2042-02-02', INPUT);
    expect(day.candidates.sanctoral.file).toBe('Sancti/02-02-quadp');
    expect(describeDecision(day, 'purificationOnPreLentSunday')).toEqual([
      { option: 'do', outcomes: { do: '02-02=02-02-quadp' }, optionsDisagree: false },
    ]);
  });

  it('2025-02-02, dimanche avant la Septuagésime : la fête du calendrier, sans décision', () => {
    const day = computeCalendarDay('2025-02-02', INPUT);
    expect(day.candidates.sanctoral.file).toBe('Sancti/02-02');
    expect(day.decisions).toEqual([]);
  });

  it('même issue sous chaque politique', () => {
    expect(computeCalendarDay('2042-02-02', INPUT, { policy: 'current' }).candidates.sanctoral.file).toBe(
      'Sancti/02-02-quadp',
    );
  });
});
