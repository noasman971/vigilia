// Point de décision firstClassOctaveDaysConcurrence (désaccord, en attente ; CR n. 13, 27, 76c, 77, 105) : samedi d'une
// octave de Ire classe. DO dit les premières Vêpres du dimanche (`hc` l. 1140-1164). Titres et sections de remplissage.
import { describe, expect, it } from 'vitest';
import { commemoratedHeaders } from '../support/commemorations.ts';
import { describeHourDecision, NOT_CONSULTED } from '../support/hour-decisions.ts';
import { computeTestHour } from '../support/hour-office.ts';

const [SATURDAY, LOW_SUNDAY] = ['Tempora/Pasc0-6', 'Tempora/Pasc1-0'];
const IN_ALBIS = {
  headers: [
    ...commemoratedHeaders(SATURDAY, 'Sabbato ficto;;Semiduplex I classis;;6.9', undefined, 'Ant 3'),
    ...commemoratedHeaders(LOW_SUNDAY, 'Dominica ficta;;Duplex I classis;;6', undefined, 'Ant 1'),
  ],
};
const PRECEDING_DAY = { overrides: { firstClassOctaveDaysConcurrence: 'preceding-day' } };
const NEXT = 'Vêpres du lendemain, rien du jour';
const DAY = 'Vêpres du jour, mémoire du lendemain';

describe('firstClassOctaveDaysConcurrence', () => {
  it('do, samedi in Albis : premières Vêpres du dimanche', () => {
    const office = computeTestHour('2026-04-11', 'vespers', IN_ALBIS);
    expect(office).toMatchObject({ file: LOW_SUNDAY, side: 1, commemorations: [] });
    expect(describeHourDecision(office, 'firstClassOctaveDaysConcurrence')).toEqual({
      traces: [{ option: 'do', outcomes: { do: NEXT, 'preceding-day': DAY }, optionsDisagree: true }],
      rules: ['concurrence.temporal-next-day'],
    });
  });

  it('preceding-day, samedi in Albis : Vêpres du samedi, mémoire du dimanche', () => {
    const office = computeTestHour('2026-04-11', 'vespers', IN_ALBIS, PRECEDING_DAY);
    expect(office).toMatchObject({
      file: SATURDAY,
      side: 3,
      commemorations: [{ file: LOW_SUNDAY, origin: 'concurrent', side: 1 }],
    });
    expect(describeHourDecision(office, 'firstClassOctaveDaysConcurrence')).toMatchObject({
      traces: [{ option: 'preceding-day' }],
      rules: ['concurrence.same-day-with-memory'],
    });
  });

  it('réglage courant : do', () => {
    const office = computeTestHour('2026-04-11', 'vespers', IN_ALBIS, { policy: 'current' });
    expect(describeHourDecision(office, 'firstClassOctaveDaysConcurrence').traces).toMatchObject([
      { option: 'do' },
    ]);
  });

  it('samedi de la Pentecôte : les Vêpres de la Trinité sous les deux options (n. 76c, 77)', () => {
    const [saturday, trinity] = ['Tempora/Pasc7-6', 'Tempora/Pent01-0'];
    const input = {
      headers: [
        ...commemoratedHeaders(saturday, 'Sabbato ficto;;Semiduplex I classis;;6.9', undefined, 'Ant 3'),
        ...commemoratedHeaders(trinity, 'Dominica ficta;;Duplex I classis;;7', undefined, 'Ant 1'),
      ],
    };
    for (const settings of [{}, PRECEDING_DAY]) {
      const office = computeTestHour('2026-05-30', 'vespers', input, settings);
      expect(office).toMatchObject({ file: trinity, side: 1 });
      expect(describeHourDecision(office, 'firstClassOctaveDaysConcurrence').traces).toMatchObject([
        { outcomes: { do: NEXT, 'preceding-day': NEXT }, optionsDisagree: false },
      ]);
    }
  });

  it('non consultée : un autre samedi', () => {
    const office = computeTestHour('2026-04-18', 'vespers', {
      headers: [
        ...commemoratedHeaders('Tempora/Pasc1-6', 'Sabbato ficto;;Feria;;1'),
        ...commemoratedHeaders('Tempora/Pasc2-0', 'Dominica ficta;;Semiduplex;;5'),
      ],
    });
    expect(office).toMatchObject({ file: 'Tempora/Pasc2-0', side: 1 });
    expect(describeHourDecision(office, 'firstClassOctaveDaysConcurrence')).toEqual(NOT_CONSULTED);
  });
});
