// Point de décision annunciationAndJosephAfterEaster (désaccord, question ouverte ; CR n. 96a, 97, 98) :
// l'Annonciation et S. Joseph tous deux reportés après Pâques (2035, 2046). Option do : Annonciation le
// lundi après le dimanche in Albis, S. Joseph le mardi ; option joseph-first : l'inverse. Les jours
// empêchés (19 et 25 mars), l'explication dit où la fête est transférée : selon l'option.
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
const CALENDAR = {
  ...INPUT,
  fixedEntries: [
    { monthDay: '03-19', file: 'Sancti/03-19' },
    { monthDay: '03-25', file: 'Sancti/03-25' },
  ],
};
/** Jours empêchés : fichier transféré ailleurs, et jour d'arrivée sous chaque option. */
const AWAY = [
  { date: '2035-03-19', file: 'Sancti/03-19', do: '04-03', 'joseph-first': '04-02' },
  { date: '2035-03-25', file: 'Sancti/03-25', do: '04-02', 'joseph-first': '04-03' },
  { date: '2046-03-19', file: 'Sancti/03-19', do: '04-03', 'joseph-first': '04-02' },
  { date: '2046-03-25', file: 'Sancti/03-25', do: '04-02', 'joseph-first': '04-03' },
] as const;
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

  it('jours empêchés : la destination notée au carnet suit l’option, avec la décision', () => {
    for (const away of AWAY) {
      for (const [option, settings] of [
        ['do', {}],
        ['joseph-first', JOSEPH_FIRST],
      ] as const) {
        const day = computeCalendarDay(away.date, CALENDAR, settings);
        const expected = { file: away.file, destination: away[option] };
        expect(day.candidates.sanctoral).toMatchObject({ file: null, transferredAway: expected });
        const step = day.steps.find((item) => item.ruleId === 'transfer.transferred-away');
        expect(step?.parameters, `${away.date} ${option}`).toEqual(expected);
        expect(step?.decision).toMatchObject({ decisionId: 'annunciationAndJosephAfterEaster', option });
        expect(describeDecision(day, 'annunciationAndJosephAfterEaster')).toEqual([
          {
            option,
            outcomes: {
              do: `${away.file} dit le ${away.do}`,
              'joseph-first': `${away.file} dit le ${away['joseph-first']}`,
            },
            optionsDisagree: true,
          },
        ]);
      }
    }
  });

  it('une seule fête reportée (2024) : même ligne, même destination, décision non consultée', () => {
    for (const settings of [{}, JOSEPH_FIRST]) {
      const day = computeCalendarDay('2024-04-08', INPUT, settings);
      expect(day.candidates.sanctoral.file).toBe('Sancti/03-25');
      expect(describeDecision(day, 'annunciationAndJosephAfterEaster')).toEqual([]);
      const impeded = computeCalendarDay('2024-03-25', CALENDAR, settings);
      expect(impeded.candidates.sanctoral.transferredAway).toEqual({
        file: 'Sancti/03-25',
        destination: '04-08',
        decision: null,
      });
      expect(describeDecision(impeded, 'annunciationAndJosephAfterEaster')).toEqual([]);
    }
  });
});
