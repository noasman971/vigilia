// Point de décision christmasOctaveSundayCommemoration (désaccord, question ouverte ; CR n. 69, 108c,
// 111b, 112c) : dimanche du 29 au 31 décembre. Option do : DO remplace le sanctoral par
// `Tempora/Nat<jour>` sans « .txt » et le lit vide ; option octave-day : le jour dans l'octave est lu,
// pour une mémoire (lot P11). Le dimanche gagne dans les deux cas.
import { describe, expect, it } from 'vitest';
import { computeTestDay, describeDayDecision, officeHeaders } from '../support/liturgical-day.ts';

const INPUT = {
  headers: [
    ...officeHeaders(
      'Tempora/Nat1-0',
      'Dominica Infra Octavam Nativitatis;;Semiduplex;;5.4;;ex Sancti/12-25',
    ),
    ...officeHeaders('Tempora/Nat31', ';;Duplex II classis;;5;;ex Sancti/12-25'),
    ...officeHeaders('Sancti/12-31r', 'S. Silvestri;;Commemoratio;;2.9;;vide C4b'),
  ],
  fixedEntries: [{ monthDay: '12-31', file: 'Sancti/12-31r' }],
};
const OUTCOMES = { do: 'Tempora/Nat31 vide', 'octave-day': 'Tempora/Nat31 lu, rang 5' };

describe('christmasOctaveSundayCommemoration', () => {
  it('option do (2023-12-31) : saint ôté par c5, puis sanctoral vide ; le dimanche gagne', () => {
    const day = computeTestDay('2023-12-31', INPUT);
    expect(day.day.occurrence.state.sanctoral).toMatchObject({ file: 'Tempora/Nat31', rank: null, value: 0 });
    expect(day.day.precedence.winnerFile).toBe('Tempora/Nat1-0');
    expect(describeDayDecision(day, 'christmasOctaveSundayCommemoration')).toEqual([
      { option: 'do', outcomes: OUTCOMES, optionsDisagree: true },
    ]);
    const ruleIds = day.steps.map((step) => step.ruleId);
    expect(ruleIds.indexOf('occurrence.c5-sanctoral-on-sunday')).toBeLessThan(
      ruleIds.indexOf('occurrence.christmas-octave-sunday'),
    );
  });

  it('2025-12-28, dimanche : T3 y place Nat1-0, mais la branche exige un jour après le 28 ; non consultée', () => {
    const day = computeTestDay('2025-12-28', {
      headers: [
        ...INPUT.headers,
        ...officeHeaders('Sancti/12-28', 'Titulus;;Duplex II classis;;5.4;;vide C3'),
      ],
      fixedEntries: [{ monthDay: '12-28', file: 'Sancti/12-28' }],
    });
    expect(day.day.candidates.temporal.file).toBe('Tempora/Nat1-0');
    expect(day.steps.map((step) => step.ruleId)).not.toContain('occurrence.christmas-octave-sunday');
    expect(day.day.occurrence.state.sanctoral.file).toBe('Sancti/12-28');
    expect(describeDayDecision(day, 'christmasOctaveSundayCommemoration')).toEqual([]);
  });

  it('option octave-day : jour dans l’octave lu (rang 5), le dimanche gagne encore', () => {
    const overrides = { christmasOctaveSundayCommemoration: 'octave-day' } as const;
    const day = computeTestDay('2023-12-31', INPUT, { overrides });
    expect(day.day.occurrence.state.sanctoral).toMatchObject({ file: 'Tempora/Nat31', value: 5 });
    expect(day.day.precedence.winnerFile).toBe('Tempora/Nat1-0');
    expect(day.day.liturgicalClass.label).toBe('II. classis');
  });
});
