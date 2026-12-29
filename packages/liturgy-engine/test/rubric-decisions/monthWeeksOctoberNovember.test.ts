// Point de décision monthWeeksOctoberNovember (désaccord, provisoire sur `do` ; VAR n. 38, 39 ; CR n. 19, 225) : semaines de
// l'Écriture omises en octobre et en novembre (`Date` l. 230-244). Le calcul des deux lectures a ses tests dans
// `test/dates/month-week.test.ts`. Titres de remplissage.
import { describe, expect, it } from 'vitest';
import { openHourContext } from '../../src/office/compute-hour.ts';
import type { OfficeHour } from '../../src/office/office-types.ts';
import { readOfficeText } from '../../src/office/texts/office-texts.ts';
import { createTestCalendarData } from '../support/calendar-data.ts';
import { describeHourDecision, NOT_CONSULTED } from '../support/hour-decisions.ts';
import { computeTestHour } from '../support/hour-office.ts';
import { officeHeaders } from '../support/liturgical-day.ts';
import { createTestTextLookup } from '../support/mass-texts.ts';
import { officeSections } from '../support/office-texts.ts';

const INPUT = {
  comment: { Hebdomadae: 'I.\nII.\nIII.\nIV.\nV.', Menses: 'Augusti\nSeptembris\nOctobris\nNovembris' },
  headers: ['Pent21-2', 'Pent21-3', 'Pent20-6', 'Pent18-3', 'Pent18-4'].flatMap((week) =>
    officeHeaders(`Tempora/${week}`, 'Feria ficta;;Feria;;1'),
  ),
};
const compute = (date: string, hour: OfficeHour, settings = {}) =>
  computeTestHour(date, hour, INPUT, settings);
const LAST_WEEKS = { overrides: { monthWeeksOctoberNovember: 'last-weeks-omitted' } };

describe('monthWeeksOctoberNovember', () => {
  // Mardi 20 octobre 2026 : le premier dimanche est le 4, DO saute la IIIe semaine.
  const OUTCOMES = { do: 'semaine 104-2', 'last-weeks-omitted': 'semaine 103-2' };

  it('do : la semaine de DO, à chaque heure du jour', () => {
    for (const hour of ['matins', 'lauds', 'none'] as const) {
      const office = compute('2026-10-20', hour);
      expect(office.monthWeek).toBe('104-2');
      expect(describeHourDecision(office, 'monthWeeksOctoberNovember')).toEqual({
        traces: [{ option: 'do', outcomes: OUTCOMES, optionsDisagree: true }],
        rules: ['concurrence.omitted-month-week'],
      });
    }
  });

  it('last-weeks-omitted : la semaine comptée depuis le premier dimanche, et le titre qui la dit', () => {
    const office = compute('2026-10-20', 'lauds', LAST_WEEKS);
    expect(office.monthWeek).toBe('103-2');
    expect(office.title).toContain('III. Octobris');
    expect(compute('2026-10-20', 'lauds').title).toContain('IV. Octobris');
    expect(describeHourDecision(office, 'monthWeeksOctoberNovember').traces).toMatchObject([
      { option: 'last-weeks-omitted' },
    ]);
  });

  it('le soir : la semaine du jour, puis celle du lendemain', () => {
    const office = compute('2026-10-20', 'vespers', LAST_WEEKS);
    expect(office.monthWeek).toBe('103-2');
    expect(describeHourDecision(office, 'monthWeeksOctoberNovember').traces).toMatchObject([
      { outcomes: { do: 'semaine 104-2, puis 104-3', 'last-weeks-omitted': 'semaine 103-2, puis 103-3' } },
    ]);
  });

  it('les textes suivent la même semaine que le titre, le jour et le lendemain au soir', () => {
    const headers = [
      ...INPUT.headers,
      ...officeHeaders('Tempora/Pent21-0', 'Dominica ficta;;Semiduplex;;5'),
      ...['103-0', '104-0', '103-2', '104-2'].flatMap((week) =>
        officeSections(`Tempora/${week}`, { 'Ant 1': `Textus ${week}` }),
      ),
    ];
    const readAntiphon = (date: string, hour: OfficeHour, overrides = {}) => {
      const settings = { policy: 'divinum-officium', overrides } as const;
      const office = computeTestHour(date, hour, { ...INPUT, headers }, settings);
      const data = createTestCalendarData({ ...INPUT, headers });
      const { texts } = openHourContext(office, { data, texts: createTestTextLookup(headers), settings });
      return { side: office.side, text: readOfficeText(texts, texts.winner, 'Ant 1')?.text };
    };
    const { overrides } = LAST_WEEKS;
    expect(readAntiphon('2026-10-20', 'lauds')).toEqual({ side: 2, text: 'Textus 104-2\n' });
    expect(readAntiphon('2026-10-20', 'lauds', overrides)).toEqual({ side: 2, text: 'Textus 103-2\n' });
    // Samedi soir : premières Vêpres du dimanche 18 octobre, avec la semaine du lendemain.
    expect(readAntiphon('2026-10-17', 'vespers')).toEqual({ side: 1, text: 'Textus 104-0\n' });
    expect(readAntiphon('2026-10-17', 'vespers', overrides)).toEqual({ side: 1, text: 'Textus 103-0\n' });
  });

  it('réglage courant : do', () => {
    const office = compute('2026-10-20', 'lauds', { policy: 'current' });
    expect(describeHourDecision(office, 'monthWeeksOctoberNovember').traces).toMatchObject([
      { option: 'do' },
    ]);
  });

  it('non consultée : les deux lectures donnent la même semaine', () => {
    const office = compute('2026-09-30', 'lauds', LAST_WEEKS);
    expect(describeHourDecision(office, 'monthWeeksOctoberNovember')).toEqual(NOT_CONSULTED);
  });
});
