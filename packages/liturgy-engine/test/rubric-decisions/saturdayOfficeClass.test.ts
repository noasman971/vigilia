// Point de décision saturdayOfficeClass (affichage, une option, question ouverte ; CR n. 91, n° 27) :
// classe de l'office de la Vierge le samedi posé par l'occurrence, « IV. classis » (libellé de DO). Le
// 16 juillet un samedi (`Sancti/07-16sab`, commun C10) a le même libellé, sans la décision.
import { describe, expect, it } from 'vitest';
import { computeTestDay, describeDayDecision, officeHeaders } from '../support/liturgical-day.ts';

const INPUT = {
  headers: [
    ...officeHeaders('Tempora/Nat03', 'Die Tertia;;Feria;;1.2;;vide Sancti/01-01'),
    ...officeHeaders('Tempora/Pent05-6', 'Sabbato;;Feria;;1'),
    ...officeHeaders('Commune/C10b', 'Sanctæ Mariæ Sabbato;;Simplex;;1.3;;vide C10', undefined, ['horas']),
    ...officeHeaders('Sancti/07-16sab', 'Sanctæ Mariæ Sabbato;;Feria;;1.4;;ex C10', undefined, ['horas']),
  ],
};

describe('saturdayOfficeClass', () => {
  it('2026-01-03 : office du samedi, IV. classis, décision consultée', () => {
    const day = computeTestDay('2026-01-03', INPUT);
    expect(day.day.liturgicalClass).toEqual({
      classNumber: 4,
      label: 'IV. classis',
      branch: 'saturday-office',
    });
    expect(describeDayDecision(day, 'saturdayOfficeClass')).toEqual([
      { option: 'do', outcomes: { do: 'IV. classis' }, optionsDisagree: false },
    ]);
    const step = day.steps.find((item) => item.ruleId === 'class.label');
    expect(step?.decision?.decisionId).toBe('saturdayOfficeClass');
  });

  it('2022-07-16 (07-16sab) : même libellé, décision non consultée', () => {
    const day = computeTestDay('2022-07-16', INPUT);
    expect(day.day.precedence.winnerFile).toBe('Sancti/07-16sab');
    expect(day.day.liturgicalClass.branch).toBe('saturday-office');
    expect(describeDayDecision(day, 'saturdayOfficeClass')).toEqual([]);
  });
});
