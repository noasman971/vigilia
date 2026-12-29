// Point de décision secondClassFeastBeforeFirstClass (latente, provisoire sur `nothing-of-day` ; CR n. 106, 108, 111a ;
// CONC, code 3) : fête de IIe classe, puis fête de Ire classe. DO retient la fête du jour (`hc` l. 1276-1280), et ne la dit
// pas (`or` l. 670-677). Aucun soir de 2020-2050. Titres et sections de remplissage.
import { describe, expect, it } from 'vitest';
import { commemoratedHeaders } from '../support/commemorations.ts';
import { describeHourDecision, NOT_CONSULTED } from '../support/hour-decisions.ts';
import { computeTestHour, saintsOf } from '../support/hour-office.ts';
import type { HourOffice } from '../../src/office/office-types.ts';

const [DAY, NEXT] = ['Sancti/07-08', 'Sancti/07-09'];
const createInput = (dayRank: string, nextRank = 6) => ({
  headers: [
    ...commemoratedHeaders(DAY, dayRank, undefined, 'Ant 3'),
    ...commemoratedHeaders(NEXT, `S. Alii;;Duplex I classis;;${nextRank}`, undefined, 'Ant 1'),
  ],
  fixedEntries: saintsOf(DAY, NEXT),
});
const EVENING = ['2026-07-08', 'vespers', createInput('S. Ficti;;Duplex II classis;;5')] as const;
const OUTCOMES = {
  do: 'Vêpres du lendemain, mémoire du jour',
  'nothing-of-day': 'Vêpres du lendemain, rien du jour',
};
/** Offices dont une étape dit la mémoire annoncée, mais non dite. */
const listNotSaid = ({ explanation }: HourOffice) =>
  explanation.steps
    .filter(({ ruleId }) => ruleId === 'concurrence.announced-memory-not-said')
    .map(({ parameters }) => parameters.file);

describe('secondClassFeastBeforeFirstClass', () => {
  it('do : la fête du jour est annoncée, mais pas dite', () => {
    const office = computeTestHour(...EVENING);
    expect(office).toMatchObject({
      file: NEXT,
      side: 1,
      concurrent: { file: DAY, isCommemoratedAtVespers: false },
      commemorationTitle: 'Commemoratio: S. Ficti',
      commemorations: [],
    });
    expect(describeHourDecision(office, 'secondClassFeastBeforeFirstClass')).toEqual({
      traces: [{ option: 'do', outcomes: OUTCOMES, optionsDisagree: true }],
      rules: ['concurrence.next-day-with-memory'],
    });
  });

  it('do : l’explication dit que la mémoire annoncée ne se dit pas, sous le rang 7 (l. 259) et sous le 6 (l. 670)', () => {
    for (const nextRank of [7, 6]) {
      const input = createInput('S. Ficti;;Duplex II classis;;5', nextRank);
      const office = computeTestHour('2026-07-08', 'vespers', input);
      expect(office).toMatchObject({ file: NEXT, side: 1, commemorations: [] });
      expect(listNotSaid(office)).toEqual([DAY]);
    }
  });

  it('nothing-of-day, réglage courant : ni annoncée ni dite', () => {
    for (const settings of [
      { overrides: { secondClassFeastBeforeFirstClass: 'nothing-of-day' } },
      { policy: 'current' } as const,
    ]) {
      const office = computeTestHour(...EVENING, settings);
      expect(office).toMatchObject({
        file: NEXT,
        side: 1,
        concurrent: null,
        commemorated: null,
        commemorationTitle: '',
        commemorations: [],
      });
      expect(describeHourDecision(office, 'secondClassFeastBeforeFirstClass')).toMatchObject({
        traces: [{ option: 'nothing-of-day' }],
        rules: ['concurrence.first-class-next'],
      });
      expect(listNotSaid(office)).toEqual([]);
    }
  });

  it('non consultée : un dimanche (mémoire privilégiée), ou une fête de Ire classe', () => {
    for (const rank of ['Dominica ficta;;Semiduplex;;5', 'S. Ficti;;Duplex I classis;;6']) {
      const office = computeTestHour('2026-07-08', 'vespers', createInput(rank));
      expect(office.commemorations).toHaveLength(1);
      expect(describeHourDecision(office, 'secondClassFeastBeforeFirstClass')).toEqual(NOT_CONSULTED);
    }
  });
});
