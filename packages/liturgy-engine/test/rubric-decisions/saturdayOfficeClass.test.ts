// Point de décision saturdayOfficeClass (affichage, une option, question ouverte ; CR n. 91, n° 27) :
// classe de l'office de la Vierge le samedi, « IV. classis » (libellé de DO, branche du commun C10 de
// `rankname`, `hc` l. 2095-2096). Consultée pour l'office posé par l'occurrence (`Commune/C10x`) et
// pour le 16 juillet un samedi (`Sancti/07-16sab`, `ex C10`, T8 ; relecture de P10, second tour).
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

  it('2022-07-16 (07-16sab, commun C10) : même branche, même libellé, décision consultée', () => {
    const day = computeTestDay('2022-07-16', INPUT);
    expect(day.day.precedence.winnerFile).toBe('Sancti/07-16sab');
    expect(day.day.precedence.isSaturdayOffice).toBe(false);
    expect(day.day.liturgicalClass).toEqual({
      classNumber: 4,
      label: 'IV. classis',
      branch: 'saturday-office',
    });
    expect(describeDayDecision(day, 'saturdayOfficeClass')).toEqual([
      { option: 'do', outcomes: { do: 'IV. classis' }, optionsDisagree: false },
    ]);
  });

  it('un autre jour (2026-07-07, férie gagnante) : autre branche, décision non consultée', () => {
    const day = computeTestDay('2026-07-07', {
      headers: officeHeaders('Tempora/Pent06-2', 'Feria Tertia;;Feria;;1'),
    });
    expect(day.day.liturgicalClass.branch).toBe('feria');
    expect(describeDayDecision(day, 'saturdayOfficeClass')).toEqual([]);
  });
});
