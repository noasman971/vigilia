// Point de décision laurenceVigilSecondVespers (confirmation, en attente ; CR n. 34, 37b) : la vigile de S. Laurent est la
// seule à garder ses secondes Vêpres (`hc` l. 328-330). Titres de remplissage.
import { describe, expect, it } from 'vitest';
import { describeHourDecision, NOT_CONSULTED } from '../support/hour-decisions.ts';
import { computeTestHour, saintsOf } from '../support/hour-office.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

const VIGIL = 'In Vigilia ficta;;Vigilia;;3';

/** Vêpres d'une vigile, la semaine donnée. */
function computeVigil(date: string, file: string, week: string, nextWeek: string) {
  return computeTestHour(date, 'vespers', {
    headers: [
      ...officeHeaders(file, VIGIL),
      ...officeHeaders(`Tempora/${week}`, 'Feria;;Feria;;1'),
      ...officeHeaders(
        `Tempora/${nextWeek}`,
        nextWeek.endsWith('0') ? 'Dominica;;Semiduplex;;5' : 'Feria;;Feria;;1',
      ),
    ],
    fixedEntries: saintsOf(file),
  });
}

describe('laurenceVigilSecondVespers', () => {
  it('9 août en semaine : secondes Vêpres gardées, décision consultée', () => {
    // Mercredi 9 août 2023.
    const office = computeVigil('2023-08-09', 'Sancti/08-09', 'Pent10-3', 'Pent10-4');
    expect(office).toMatchObject({ file: 'Sancti/08-09', side: 3 });
    expect(describeHourDecision(office, 'laurenceVigilSecondVespers')).toEqual({
      traces: [{ option: 'do', outcomes: { do: 'secondes Vêpres gardées' }, optionsDisagree: false }],
      rules: ['concurrence.laurence-vigil-keeps-vespers'],
    });
  });

  it('une autre vigile, et un 9 août samedi : non consultée', () => {
    const assumption = computeVigil('2023-08-14', 'Sancti/08-14', 'Pent11-1', 'Pent11-2');
    expect(assumption.file).toBe('Tempora/Pent11-1');
    expect(describeHourDecision(assumption, 'laurenceVigilSecondVespers')).toEqual(NOT_CONSULTED);
    // Samedi 9 août 2025 : premières Vêpres du dimanche.
    const saturday = computeVigil('2025-08-09', 'Sancti/08-09', 'Pent08-6', 'Pent09-0');
    expect(saturday).toMatchObject({ file: 'Tempora/Pent09-0', side: 1 });
    expect(describeHourDecision(saturday, 'laurenceVigilSecondVespers')).toEqual(NOT_CONSULTED);
  });
});
