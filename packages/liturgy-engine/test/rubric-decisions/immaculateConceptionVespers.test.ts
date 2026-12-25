// Point de décision immaculateConceptionVespers (confirmation, provisoire ; CR n. 15, 105, 108a, 108b) : Immaculée
// Conception et IIe dimanche de l'Avent. La fête a ses Vêpres, avec mémoire du dimanche (`hc` l. 495, 1213-1230).
// Titres et sections de remplissage.
import { describe, expect, it } from 'vitest';
import { commemoratedHeaders } from '../support/commemorations.ts';
import { describeHourDecision, NOT_CONSULTED } from '../support/hour-decisions.ts';
import { computeTestHour, saintsOf } from '../support/hour-office.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

const FEAST = 'Sancti/12-08';
const SUNDAY = 'Tempora/Adv2-0';
const INPUT = {
  headers: [
    ...commemoratedHeaders(FEAST, 'In Conceptione Immaculata;;Duplex I classis;;6.01', undefined, 'Ant 3'),
    ...commemoratedHeaders(SUNDAY, 'Dominica II ficta Adventus;;Semiduplex;;6.01', undefined, 'Ant 1'),
    ...['Adv1-6', 'Adv2-1', 'Adv2-2'].flatMap((week) =>
      officeHeaders(`Tempora/${week}`, 'Feria ficta Adventus;;Feria major;;3'),
    ),
  ],
  fixedEntries: saintsOf(FEAST),
};
const CONSULTED = {
  traces: [{ option: 'do', outcomes: { do: `Vêpres de ${FEAST}` }, optionsDisagree: false }],
  rules: ['concurrence.immaculate-and-sunday'],
};

describe('immaculateConceptionVespers', () => {
  it('8 décembre un samedi : Vêpres de la fête, mémoire du dimanche', () => {
    const office = computeTestHour('2029-12-08', 'vespers', INPUT);
    expect(office).toMatchObject({
      file: FEAST,
      side: 3,
      commemorations: [{ file: SUNDAY, origin: 'concurrent', side: 1 }],
    });
    expect(describeHourDecision(office, 'immaculateConceptionVespers')).toEqual(CONSULTED);
  });

  it('8 décembre un dimanche : la veille, premières Vêpres de la fête, mémoire du dimanche empêché', () => {
    const office = computeTestHour('2024-12-07', 'vespers', INPUT);
    expect(office).toMatchObject({
      file: FEAST,
      side: 1,
      commemorations: [{ file: SUNDAY, origin: 'next-day', side: 1 }],
    });
    expect(describeHourDecision(office, 'immaculateConceptionVespers')).toEqual(CONSULTED);
  });

  it('non consultée : la fête loin du dimanche', () => {
    // Mardi 8 décembre 2026.
    const office = computeTestHour('2026-12-08', 'vespers', INPUT);
    expect(office).toMatchObject({ file: FEAST, side: 3 });
    expect(describeHourDecision(office, 'immaculateConceptionVespers')).toEqual(NOT_CONSULTED);
  });
});
