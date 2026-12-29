// Point de décision lordsFeastReplacingSundayConcurrence (confirmation, provisoire ; CR n. 16a, 17, 37c) : une fête du
// Seigneur de IIe classe qui prend la place d'un dimanche a ses premières Vêpres, sans mémoire du dimanche (`hc` l.
// 1050-1053). Titres et sections de remplissage.
import { describe, expect, it } from 'vitest';
import { commemoratedHeaders } from '../support/commemorations.ts';
import { describeHourDecision, NOT_CONSULTED } from '../support/hour-decisions.ts';
import { computeTestHour, saintsOf } from '../support/hour-office.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

/** Samedi 5 août 2023, puis dimanche 6 : la fête sur le dimanche. */
function computeEve(rank: string, rule?: string) {
  return computeTestHour('2023-08-05', 'vespers', {
    headers: [
      ...commemoratedHeaders('Sancti/08-06', rank, rule, 'Ant 1'),
      ...commemoratedHeaders('Tempora/Pent10-0', 'Dominica X ficta;;Semiduplex;;5', undefined, 'Ant 1'),
      ...officeHeaders('Tempora/Pent09-6', 'Sabbato;;Feria;;1'),
    ],
    fixedEntries: saintsOf('Sancti/08-06'),
  });
}

describe('lordsFeastReplacingSundayConcurrence', () => {
  it('samedi : premières Vêpres de la fête, sans mémoire du dimanche', () => {
    const office = computeEve('Festum fictum;;Duplex II classis;;5', 'Festum Domini');
    expect(office).toMatchObject({ file: 'Sancti/08-06', side: 1, commemorations: [] });
    expect(describeHourDecision(office, 'lordsFeastReplacingSundayConcurrence')).toEqual({
      traces: [
        { option: 'do', outcomes: { do: 'premières Vêpres, comme le dimanche' }, optionsDisagree: false },
      ],
      rules: ['concurrence.lords-feast-for-sunday'],
    });
  });

  it('non consultée : fête de Ire classe, qui a toujours ses premières Vêpres, ou fête d’un saint', () => {
    for (const office of [
      computeEve('Festum fictum;;Duplex I classis;;6', 'Festum Domini'),
      computeEve('S. Ficti;;Duplex II classis;;5'),
    ]) {
      expect(describeHourDecision(office, 'lordsFeastReplacingSundayConcurrence')).toEqual(NOT_CONSULTED);
    }
  });

  it('non consultée : un autre jour que le samedi, la fête n’a pas de premières Vêpres (n. 37c)', () => {
    const office = computeTestHour('2026-08-05', 'vespers', {
      headers: [
        ...officeHeaders('Sancti/08-06', 'Festum fictum;;Duplex II classis;;5', 'Festum Domini'),
        ...officeHeaders('Tempora/Pent10-3', 'Feria;;Feria;;1'),
      ],
      fixedEntries: saintsOf('Sancti/08-06'),
    });
    expect(office).toMatchObject({ file: 'Tempora/Pent10-3', side: 3 });
    expect(describeHourDecision(office, 'lordsFeastReplacingSundayConcurrence')).toEqual(NOT_CONSULTED);
  });
});
