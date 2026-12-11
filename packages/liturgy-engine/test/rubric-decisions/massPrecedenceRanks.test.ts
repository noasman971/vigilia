// Point de décision massPrecedenceRanks (lecture provisoire `office-ranks` ; CR n. 91) : quand les rangs
// de la messe et ceux de l'office ne donnent pas le même côté gagnant, la messe garde ses rangs (do) ou
// prend le côté de l'office (office-ranks). Seul jour en 2020-2050 : 2049-03-09 (mesuré), dont les rangs
// sont repris ici : férie de Carême de rang 3.9 à l'office et 2.1 à la messe, fête de rang 3.
import { describe, expect, it } from 'vitest';
import { officeHeaders } from '../support/liturgical-day.ts';
import { describeMassDecision, planTestMass } from '../support/mass-plan.ts';

const INPUT = {
  headers: [
    ...officeHeaders('Tempora/Quad1-2', ';;Feria major;;3.9', undefined, ['horas']),
    ...officeHeaders('Tempora/Quad1-2', ';;Feria major;;2.1', undefined, ['missa']),
    ...officeHeaders('Sancti/03-09', 'Festum fictum;;Duplex;;3;;vide C7a'),
  ],
  fixedEntries: [{ monthDay: '03-09', file: 'Sancti/03-09' }],
};
const OUTCOMES = { do: 'Sancti/03-09', 'office-ranks': 'Tempora/Quad1-2' };

describe('massPrecedenceRanks', () => {
  it('option do : la messe garde ses rangs (la fête)', () => {
    const planned = planTestMass('2049-03-09', INPUT);
    expect(planned.plan.day.precedence.winnerFile).toBe('Sancti/03-09');
    expect(describeMassDecision(planned, 'massPrecedenceRanks')).toEqual([
      { option: 'do', outcomes: OUTCOMES, optionsDisagree: true },
    ]);
  });

  it('réglage courant (office-ranks) : le côté de l’office, décision notée en tête du carnet', () => {
    const planned = planTestMass('2049-03-09', INPUT, { policy: 'current' });
    const { day } = planned.plan;
    expect(day.precedence.winnerFile).toBe('Tempora/Quad1-2');
    expect(day.occurrence.winner.ruleId).toBe('occurrence.office-ranks-for-mass');
    expect(day.occurrence.winner.decision?.decisionId).toBe('massPrecedenceRanks');
    expect(planned.plan.explanation.decisions[0]?.decisionId).toBe('massPrecedenceRanks');
    expect(planned.plan.masses[0]?.file).toBe('Tempora/Quad1-2');
  });

  it('même côté gagnant dans les deux domaines : non consultée', () => {
    const planned = planTestMass('2049-03-09', {
      headers: [
        ...officeHeaders('Tempora/Quad1-2', ';;Feria major;;2.1'),
        ...officeHeaders('Sancti/03-09', 'Festum fictum;;Duplex;;3;;vide C7a'),
      ],
      fixedEntries: INPUT.fixedEntries,
    });
    expect(planned.plan.day.precedence.winnerFile).toBe('Sancti/03-09');
    expect(describeMassDecision(planned, 'massPrecedenceRanks')).toEqual([]);
  });
});
