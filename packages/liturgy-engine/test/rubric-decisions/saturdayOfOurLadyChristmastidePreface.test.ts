// Point de décision saturdayOfOurLadyChristmastidePreface (en attente ; réglage do ; CR n. 482, 484b, 485b,
// 495) : messe de la Vierge le samedi du 2 au 12 janvier. DO : préface de la Vierge (`Prefatio=Maria` de
// la règle). Option christmas-january-2-5 : préface de Noël du 2 au 5 janvier (lecture large de n. 484b,
// qui prime sur la préface propre), de la Vierge ensuite.
import { describe, expect, it } from 'vitest';
import { describeMassDecision, planTestMass, readFirstMass } from '../support/mass-plan.ts';

/** Commun du samedi de la Vierge (`C10b` après l'Épiphanie), en-têtes de remplissage. */
const INPUT = {
  headers: (['horas', 'missa'] as const).flatMap((domain) => [
    { domain, file: 'Commune/C10b', section: 'Rank', text: 'Sanctæ Mariæ Sabbato;;Simplex;;1.3' },
    { domain, file: 'Commune/C10b', section: 'Rule', text: 'Gloria\nPrefatio=Maria=veneratione;' },
  ]),
};
const OVERRIDES = { saturdayOfOurLadyChristmastidePreface: 'christmas-january-2-5' };

describe('saturdayOfOurLadyChristmastidePreface', () => {
  it('samedi 2 janvier : Vierge sous do, Noël sous christmas-january-2-5', () => {
    const planned = planTestMass('2027-01-02', INPUT);
    expect(planned.plan.day.precedence.isSaturdayOffice).toBe(true);
    expect(readFirstMass(planned).preface).toBe('Maria');
    expect(describeMassDecision(planned, 'saturdayOfOurLadyChristmastidePreface')).toEqual([
      { option: 'do', outcomes: { do: 'Maria', 'christmas-january-2-5': 'Nat' }, optionsDisagree: true },
    ]);
    const overrides = OVERRIDES;
    expect(readFirstMass(planTestMass('2027-01-02', INPUT, { overrides })).preface).toBe('Nat');
  });

  it('samedi 9 janvier : consultée, les options s’accordent (Vierge)', () => {
    const planned = planTestMass('2027-01-09', INPUT, { overrides: OVERRIDES });
    expect(readFirstMass(planned).preface).toBe('Maria');
    expect(describeMassDecision(planned, 'saturdayOfOurLadyChristmastidePreface')).toEqual([
      {
        option: 'christmas-january-2-5',
        outcomes: { do: 'Maria', 'christmas-january-2-5': 'Maria' },
        optionsDisagree: false,
      },
    ]);
  });

  it('samedi 16 janvier : non consultée', () => {
    const planned = planTestMass('2027-01-16', INPUT);
    expect(describeMassDecision(planned, 'saturdayOfOurLadyChristmastidePreface')).toEqual([]);
  });
});
