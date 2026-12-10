// Point de décision annunciationAndJosephAfterEaster (désaccord, question ouverte ; CR n. 96a, 97, 98) :
// l'Annonciation et S. Joseph tous deux reportés après Pâques (2035, 2046). Option do : Annonciation le
// lundi après le dimanche in Albis, S. Joseph le mardi ; option joseph-first : l'inverse.
import { describe, expect, it } from 'vitest';
import { computeCalendarDay, describeDecision } from '../support/calendar-day.ts';
import { rankHeaders } from '../support/calendar-data.ts';

const INPUT = {
  headers: [
    ...rankHeaders('Sancti/03-25', 'Titulus primus;;Duplex I classis;;6.5'),
    ...rankHeaders('Sancti/03-19', 'Titulus secundus;;Duplex I classis;;6.5'),
  ],
};
const JOSEPH_FIRST = { overrides: { annunciationAndJosephAfterEaster: 'joseph-first' } } as const;
const OUTCOMES = {
  '2035-04-02': { do: '04-02=03-25', 'joseph-first': '04-02=03-19' },
  '2035-04-03': { do: '04-03=03-19', 'joseph-first': '04-03=03-25' },
};

describe('annunciationAndJosephAfterEaster', () => {
  it('option do : Annonciation le 2 avril 2035, S. Joseph le 3', () => {
    expect(computeCalendarDay('2035-04-02', INPUT).candidates.sanctoral.file).toBe('Sancti/03-25');
    expect(computeCalendarDay('2035-04-03', INPUT).candidates.sanctoral.file).toBe('Sancti/03-19');
    for (const [date, outcomes] of Object.entries(OUTCOMES)) {
      expect(describeDecision(computeCalendarDay(date, INPUT), 'annunciationAndJosephAfterEaster')).toEqual([
        { option: 'do', outcomes, optionsDisagree: true },
      ]);
    }
  });

  it('option joseph-first : S. Joseph le 2 avril 2035, Annonciation le 3', () => {
    const monday = computeCalendarDay('2035-04-02', INPUT, JOSEPH_FIRST);
    expect(monday.candidates.sanctoral.file).toBe('Sancti/03-19');
    expect(monday.decisions[0]).toMatchObject({ option: 'joseph-first', isOverride: true });
    expect(computeCalendarDay('2035-04-03', INPUT, JOSEPH_FIRST).candidates.sanctoral.file).toBe(
      'Sancti/03-25',
    );
  });

  it('une seule fête reportée (2024) : même ligne, décision non consultée', () => {
    for (const settings of [{}, JOSEPH_FIRST]) {
      const day = computeCalendarDay('2024-04-08', INPUT, settings);
      expect(day.candidates.sanctoral.file).toBe('Sancti/03-25');
      expect(describeDecision(day, 'annunciationAndJosephAfterEaster')).toEqual([]);
    }
  });
});
