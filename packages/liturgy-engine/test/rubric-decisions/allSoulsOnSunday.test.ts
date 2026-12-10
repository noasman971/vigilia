// Point de décision allSoulsOnSunday (confirmation ; CR n. 16b, 91, 96b) : les Défunts un dimanche, le
// dimanche est gardé et les Défunts reportés au lundi 3 novembre (T9). DO place au 2 un fichier que
// l'occurrence ôte (11-02oct) ; le moteur ôte l'office du jour (X-X), même effet.
import { describe, expect, it } from 'vitest';
import { computeCalendarDay, describeDecision } from '../support/calendar-day.ts';
import { rankHeaders } from '../support/calendar-data.ts';

const INPUT = {
  fixedEntries: [
    { monthDay: '11-02', file: 'Sancti/11-02' },
    { monthDay: '11-03', file: 'Sancti/11-03' },
  ],
  headers: [
    ...rankHeaders('Sancti/11-02', 'Titulus;;Duplex I classis;;6'),
    ...rankHeaders('Sancti/11-03sec', 'Titulus;;Duplex I classis;;6'),
  ],
};

describe('allSoulsOnSunday', () => {
  it('2025-11-02, un dimanche : pas d’office du sanctoral', () => {
    const day = computeCalendarDay('2025-11-02', INPUT);
    expect(day.candidates.sanctoral).toMatchObject({ file: 'Sancti/X-X', office: null });
    expect(describeDecision(day, 'allSoulsOnSunday')).toEqual([
      { option: 'do', outcomes: { do: '11-02=X-X' }, optionsDisagree: false },
    ]);
    expect(day.steps.map((step) => step.ruleId)).toEqual([
      'transfer.t9-all-souls-on-sunday',
      'transfer.t9-octave-day-placeholder',
    ]);
  });

  it('2025-11-03 : les Défunts (11-03sec), sans décision', () => {
    const day = computeCalendarDay('2025-11-03', INPUT);
    expect(day.candidates.sanctoral.file).toBe('Sancti/11-03sec');
    expect(day.candidates.sanctoral.office?.rank?.rank).toBe(6);
    expect(day.decisions).toEqual([]);
  });

  it('un 2 novembre en semaine : la fête du calendrier', () => {
    expect(computeCalendarDay('2026-11-02', INPUT).candidates.sanctoral.file).toBe('Sancti/11-02');
  });
});
