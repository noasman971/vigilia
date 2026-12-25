// Point de décision concurrentUnderHighestRank (désaccord, en attente ; CR n. 105, 108b, 111a) : secondes Vêpres d'un jour
// de rang 7, suivi d'une fête de Ire classe. DO retient la mémoire, puis n'en dit aucune (`or` l. 259). Un seul soir de
// 2020-2050 : 24 juin 2038. Titres et sections de remplissage.
import { describe, expect, it } from 'vitest';
import { commemoratedHeaders } from '../support/commemorations.ts';
import { describeHourDecision, NOT_CONSULTED } from '../support/hour-decisions.ts';
import { computeTestHour, saintsOf } from '../support/hour-office.ts';

const [DAY, NEXT] = ['Sancti/07-08', 'Sancti/07-09'];
const createInput = (dayRank: number, nextRank: number, nextRule?: string) => ({
  headers: [
    ...commemoratedHeaders(DAY, `Festum fictum;;Duplex I classis;;${dayRank}`, undefined, 'Ant 3'),
    ...commemoratedHeaders(NEXT, `S. Alii;;Duplex I classis;;${nextRank}`, nextRule, 'Ant 1'),
  ],
  fixedEntries: saintsOf(DAY, NEXT),
});
const EVENING = ['2026-07-08', 'vespers', createInput(7, 6)] as const;
const OUTCOMES = { do: 'aucune mémoire', 'commemorate-following-day': `mémoire : ${NEXT}` };

describe('concurrentUnderHighestRank', () => {
  it('do : l’autre office est retenu, sa mémoire n’est pas dite', () => {
    const office = computeTestHour(...EVENING);
    expect(office).toMatchObject({
      file: DAY,
      side: 3,
      concurrent: { file: NEXT, side: 1, isCommemoratedAtVespers: false },
      commemorations: [],
    });
    expect(describeHourDecision(office, 'concurrentUnderHighestRank')).toEqual({
      traces: [{ option: 'do', outcomes: OUTCOMES, optionsDisagree: true }],
      rules: ['concurrence.no-memory-under-highest-rank'],
    });
  });

  it('commemorate-following-day : la mémoire du lendemain', () => {
    const settings = { overrides: { concurrentUnderHighestRank: 'commemorate-following-day' } };
    const office = computeTestHour(...EVENING, settings);
    expect(office).toMatchObject({
      concurrent: { isCommemoratedAtVespers: true },
      commemorations: [{ file: NEXT, origin: 'concurrent', side: 1 }],
    });
    expect(describeHourDecision(office, 'concurrentUnderHighestRank')).toMatchObject({
      traces: [{ option: 'commemorate-following-day' }],
      rules: ['concurrence.vespers-memories'],
    });
  });

  it('réglage courant : do', () => {
    const office = computeTestHour(...EVENING, { policy: 'current' });
    expect(describeHourDecision(office, 'concurrentUnderHighestRank').traces).toMatchObject([
      { option: 'do' },
    ]);
  });

  it('non consultée : rang 6, la mémoire se dit ; ou aucun office retenu', () => {
    const lower = computeTestHour('2026-07-08', 'vespers', createInput(6, 6));
    expect(lower.commemorations).toMatchObject([{ file: NEXT }]);
    expect(describeHourDecision(lower, 'concurrentUnderHighestRank')).toEqual(NOT_CONSULTED);
    const alone = computeTestHour('2026-07-08', 'vespers', createInput(7, 3));
    expect(alone.concurrent).toBeNull();
    expect(describeHourDecision(alone, 'concurrentUnderHighestRank')).toEqual(NOT_CONSULTED);
  });
});
