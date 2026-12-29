// Point de décision allSoulsFirstVespers (confirmation, provisoire ; VAR n. 58) : l'office des défunts commence à Matines, il
// n'a pas de premières Vêpres (`hc` l. 307-311, 1043). Titres de remplissage.
import { describe, expect, it } from 'vitest';
import { describeHourDecision, NOT_CONSULTED } from '../support/hour-decisions.ts';
import { computeTestHour, saintsOf } from '../support/hour-office.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

const TRACE = {
  option: 'do',
  outcomes: { do: 'sans premières Vêpres : l’office commence à Matines' },
  optionsDisagree: false,
};
const CONSULTED = { traces: [TRACE], rules: ['concurrence.eve-of-all-souls'] };
const ALL_SOULS = 'Omnium Fidelium Defunctorum;;Duplex I classis;;6.5';
const INPUT = {
  headers: [
    ...officeHeaders('Sancti/11-01', 'Omnium Sanctorum ficta;;Duplex I classis;;6'),
    ...officeHeaders('Sancti/11-02', ALL_SOULS),
    ...officeHeaders('Sancti/11-03sec', ALL_SOULS, 'No prima vespera'),
    ...officeHeaders('Tempora/Pent21-0', 'Dominica;;Semiduplex;;5'),
    ...['Pent21-1', 'Pent21-2', 'Pent21-3', 'Pent20-6'].flatMap((week) =>
      officeHeaders(`Tempora/${week}`, 'Feria;;Feria;;1'),
    ),
  ],
  fixedEntries: saintsOf('Sancti/11-01', 'Sancti/11-02'),
};

describe('allSoulsFirstVespers', () => {
  it('1er novembre au soir : secondes Vêpres de la Toussaint, sans mémoire des défunts', () => {
    // Mardi 1er novembre 2022.
    const office = computeTestHour('2022-11-01', 'vespers', INPUT);
    expect(office).toMatchObject({ file: 'Sancti/11-01', side: 3, concurrent: null, commemorations: [] });
    expect(describeHourDecision(office, 'allSoulsFirstVespers')).toEqual(CONSULTED);
  });

  it('2 novembre un dimanche : les défunts au 3, la question passe au 2 au soir', () => {
    const saturday = computeTestHour('2025-11-01', 'vespers', INPUT);
    expect(describeHourDecision(saturday, 'allSoulsFirstVespers')).toEqual(NOT_CONSULTED);
    const sunday = computeTestHour('2025-11-02', 'vespers', INPUT);
    expect(sunday).toMatchObject({ file: 'Tempora/Pent21-0', side: 3 });
    expect(describeHourDecision(sunday, 'allSoulsFirstVespers')).toEqual(CONSULTED);
  });

  it('non consultée le 2 novembre au soir', () => {
    const office = computeTestHour('2022-11-02', 'vespers', INPUT);
    expect(office).toMatchObject({ file: 'Sancti/11-02', side: 3 });
    expect(describeHourDecision(office, 'allSoulsFirstVespers')).toEqual(NOT_CONSULTED);
  });
});
