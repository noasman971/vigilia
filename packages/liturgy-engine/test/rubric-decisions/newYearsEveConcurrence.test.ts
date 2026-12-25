// Point de décision newYearsEveConcurrence (désaccord, en attente ; CR n. 104, 108c, 112a ; CONC, code 2) : le 31 décembre
// au soir, mémoire du jour qui finit ? DO : non, deux fois (`hc` l. 1283 ; « no commemoratio » dans la [Rule] du 1er
// janvier). Titres et sections de remplissage.
import { describe, expect, it } from 'vitest';
import { commemoratedHeaders } from '../support/commemorations.ts';
import { describeHourDecision, NOT_CONSULTED } from '../support/hour-decisions.ts';
import { computeTestHour, saintsOf } from '../support/hour-office.ts';

const [DAY, NEW_YEAR] = ['Tempora/Nat31', 'Sancti/01-01'];
const createInput = (day: string, rank: string) => ({
  headers: [
    ...commemoratedHeaders(day, rank, undefined, 'Ant 3'),
    ...commemoratedHeaders(NEW_YEAR, 'Die ficta;;Duplex I classis;;6', 'no commemoratio', 'Ant 1'),
  ],
  fixedEntries: saintsOf(NEW_YEAR),
});
// Jeudi 31 décembre 2026.
const EVENING = [
  '2026-12-31',
  'vespers',
  createInput(DAY, 'Die VII infra Octavam Nativitatis;;Duplex II classis;;5'),
] as const;
const OUTCOMES = {
  do: 'Vêpres du lendemain, rien du jour',
  'commemorate-day': 'Vêpres du lendemain, mémoire du jour',
};
const COMMEMORATE = { overrides: { newYearsEveConcurrence: 'commemorate-day' } };

describe('newYearsEveConcurrence', () => {
  it('do : premières Vêpres du 1er janvier, rien du jour', () => {
    const office = computeTestHour(...EVENING);
    expect(office).toMatchObject({ file: NEW_YEAR, side: 1, concurrent: null, commemorations: [] });
    expect(describeHourDecision(office, 'newYearsEveConcurrence')).toEqual({
      traces: [{ option: 'do', outcomes: OUTCOMES, optionsDisagree: true }],
      rules: ['concurrence.christmas-or-new-year-eve'],
    });
  });

  it('commemorate-day : mémoire du jour, malgré « no commemoratio »', () => {
    const office = computeTestHour(...EVENING, COMMEMORATE);
    expect(office.concurrent).toEqual({ file: DAY, side: 3, rank: 5, isCommemoratedAtVespers: true });
    expect(office.commemorations).toMatchObject([{ file: DAY, origin: 'concurrent', side: 3 }]);
    expect(describeHourDecision(office, 'newYearsEveConcurrence')).toMatchObject({
      traces: [{ option: 'commemorate-day' }],
      rules: ['concurrence.next-day-with-memory'],
    });
  });

  it('commemorate-day, un dimanche : mémoire du dimanche', () => {
    const sunday = 'Tempora/Nat1-0';
    const input = createInput(sunday, 'Dominica Infra Octavam Nativitatis;;Semiduplex;;5.4');
    const office = computeTestHour('2023-12-31', 'vespers', input, COMMEMORATE);
    expect(office.commemorations).toMatchObject([{ file: sunday, side: 3 }]);
  });

  it('réglage courant : do', () => {
    const office = computeTestHour(...EVENING, { policy: 'current' });
    expect(describeHourDecision(office, 'newYearsEveConcurrence').traces).toMatchObject([{ option: 'do' }]);
  });

  it('non consultée : la veille de Noël, que la même branche de DO nomme', () => {
    const office = computeTestHour('2026-12-24', 'vespers', {
      headers: [
        ...commemoratedHeaders('Sancti/12-24', 'Feria ficta;;Feria;;5'),
        ...commemoratedHeaders('Sancti/12-25', 'In Nativitate ficta;;Duplex I classis;;7'),
      ],
      fixedEntries: saintsOf('Sancti/12-24', 'Sancti/12-25'),
    });
    expect(office).toMatchObject({ file: 'Sancti/12-25', side: 1 });
    expect(describeHourDecision(office, 'newYearsEveConcurrence')).toEqual(NOT_CONSULTED);
  });
});
