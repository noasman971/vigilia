// Point de décision saturdayJanuary12Office (désaccord, lecture provisoire `saturday-office` ; CR n. 78) :
// samedi 12 janvier (13 un dimanche). Option do : la férie `Sancti/01-12` (1.8) empêche l'office de la
// Vierge (seuil 1.4) ; option saturday-office : l'office de la Vierge (`Commune/C10b`).
import { describe, expect, it } from 'vitest';
import { computeTestDay, describeDayDecision, officeHeaders } from '../support/liturgical-day.ts';

const INPUT = {
  headers: [
    ...officeHeaders('Tempora/Nat12', 'Titulus primus;;Feria;;1;;'),
    ...officeHeaders('Sancti/01-12', 'Die Duodecima;;Feria;;1.8;;vide Sancti/01-06'),
    ...officeHeaders('Commune/C10b', 'Sanctæ Mariæ Sabbato;;Simplex;;1.3;;vide C10', undefined, ['horas']),
  ],
  fixedEntries: [{ monthDay: '01-12', file: 'Sancti/01-12' }],
};
const OUTCOMES = { do: 'Sancti/01-12 (férie)', 'saturday-office': 'office de la Vierge le samedi' };

describe('saturdayJanuary12Office', () => {
  it('option do (2030-01-12) : la férie gagne, l’office du samedi est empêché', () => {
    const day = computeTestDay('2030-01-12', INPUT);
    expect(day.day.precedence.winnerFile).toBe('Sancti/01-12');
    expect(day.day.liturgicalClass).toMatchObject({ label: 'IV. classis', branch: 'feria' });
    expect(describeDayDecision(day, 'saturdayJanuary12Office')).toEqual([
      { option: 'do', outcomes: OUTCOMES, optionsDisagree: true },
    ]);
    expect(day.steps.map((step) => step.ruleId)).toContain('occurrence.saturday-of-our-lady-impeded');
  });

  it('réglage courant (saturday-office) : office de la Vierge, C10b', () => {
    const day = computeTestDay('2030-01-12', INPUT, { policy: 'current' });
    expect(day.day.precedence.winnerFile).toBe('Commune/C10b');
    expect(day.day.precedence.isSaturdayOffice).toBe(true);
    expect(day.day.liturgicalClass).toMatchObject({ label: 'IV. classis', branch: 'saturday-office' });
    expect(describeDayDecision(day, 'saturdayJanuary12Office')[0]?.option).toBe('saturday-office');
    // Le modèle de occurrence.saturday-of-our-lady dit « tout est sous le rang 1.4 » : règle à part.
    const step = day.steps.find((item) => item.ruleId === 'occurrence.saturday-of-our-lady-january-12');
    expect(step?.parameters).toEqual({ file: 'Commune/C10b', sanctoral: 'Sancti/01-12' });
    expect(day.steps.map((item) => item.ruleId)).not.toContain('occurrence.saturday-of-our-lady');
  });

  it('autre jour du 12 janvier (2026, un lundi) : non consultée', () => {
    expect(computeTestDay('2026-01-12', INPUT).decisions).toEqual([]);
  });
});
