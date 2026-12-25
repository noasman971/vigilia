// Point de décision eveningMonthWeek (désaccord, en attente ; aucune règle lue) : le soir, semaine du mois. DO garde celle du
// dernier fichier lu, qui n'est pas toujours celui de l'office dit (`SS` l. 885 ; `hc` l. 1660-1678). Titres de remplissage.
import { describe, expect, it } from 'vitest';
import { decideEveningMonthWeek } from '../../src/concurrence/month-week-decisions.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { createDecisionContext } from '../support/calendar-data.ts';
import { describeHourDecision, NOT_CONSULTED } from '../support/hour-decisions.ts';
import { computeTestHour, saintsOf } from '../support/hour-office.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

// Vendredi 14 août 2020, veille de l'Assomption : DO a lu en dernier la férie du 14.
const INPUT = {
  headers: [
    ...officeHeaders('Tempora/Pent10-5', 'Feria ficta;;Feria;;1'),
    ...officeHeaders('Tempora/Pent10-6', 'Sabbato ficto;;Feria;;1'),
    ...officeHeaders('Sancti/08-15', 'In Assumptione ficta;;Duplex I classis;;6'),
  ],
  fixedEntries: saintsOf('Sancti/08-15'),
};
const EVENING = ['2020-08-14', 'vespers', INPUT] as const;
const OUTCOMES = { do: 'semaine 082-5', 'office-week': 'semaine 082-6' };

describe('eveningMonthWeek', () => {
  it('do : la semaine du dernier fichier lu, celle du jour', () => {
    const office = computeTestHour(...EVENING);
    expect(office).toMatchObject({ file: 'Sancti/08-15', side: 1, monthWeek: '082-5' });
    expect(describeHourDecision(office, 'eveningMonthWeek')).toEqual({
      traces: [{ option: 'do', outcomes: OUTCOMES, optionsDisagree: true }],
      rules: ['concurrence.evening-month-week'],
    });
  });

  it('office-week : la semaine de l’office dit', () => {
    const office = computeTestHour(...EVENING, { overrides: { eveningMonthWeek: 'office-week' } });
    expect(office.monthWeek).toBe('082-6');
    expect(describeHourDecision(office, 'eveningMonthWeek').traces).toMatchObject([
      { option: 'office-week' },
    ]);
  });

  it('réglage courant : do', () => {
    const office = computeTestHour(...EVENING, { policy: 'current' });
    expect(describeHourDecision(office, 'eveningMonthWeek').traces).toMatchObject([{ option: 'do' }]);
  });

  it('non consultée : le jour, ou un soir où les deux semaines sont la même', () => {
    expect(describeHourDecision(computeTestHour('2020-08-14', 'lauds', INPUT), 'eveningMonthWeek')).toEqual(
      NOT_CONSULTED,
    );
    const ordinary = computeTestHour('2020-08-13', 'vespers', {
      headers: [...INPUT.headers, ...officeHeaders('Tempora/Pent10-4', 'Feria ficta;;Feria;;1')],
    });
    expect(ordinary.monthWeek).toBe('082-4');
    expect(describeHourDecision(ordinary, 'eveningMonthWeek')).toEqual(NOT_CONSULTED);
  });

  it('aucun fichier à semaine du mois lu : aucune semaine, sans question', () => {
    const readings = {
      scriptureFile: null,
      communeFile: null,
      retained: null,
      isRetainedNextDay: false,
      winnerFile: 'Sancti/08-15',
      isNextDay: true,
      nextDayMemories: [],
      dayMemories: [],
      temporalFile: null,
      nextTemporalFile: null,
    };
    const evening = { date: parseCivilDate('2020-08-14'), reading: undefined, readings };
    const decisions = createDecisionContext('divinum-officium', { eveningMonthWeek: 'office-week' });
    expect(decideEveningMonthWeek(evening, decisions)).toBeNull();
  });
});
