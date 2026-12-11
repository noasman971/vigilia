// Point de décision massNumbersShown (affichage, en attente ; réglage do) : un jour à plusieurs messes
// (règle « multiple3 », « celebranda aut … »), DO montre la messe 1 ; l'autre option laisse le choix.
// Consultée seulement les jours à plusieurs messes (207 jours en 2020-2050, mesuré). Le moteur calcule
// toujours toutes les messes du jour (`setmissanumber`, missa.pl l. 474-499).
import { describe, expect, it } from 'vitest';
import { officeHeaders } from '../support/liturgical-day.ts';
import { describeMassDecision, planTestMass } from '../support/mass-plan.ts';

const multipleMasses = (rule: string) => ({
  headers: [
    ...officeHeaders('Tempora/Pent06-2', 'Feria;;Feria;;1'),
    ...officeHeaders('Sancti/07-07', 'Festum fictum;;Duplex;;3', rule),
    ...officeHeaders('Sancti/07-07m2', 'Festum fictum;;Duplex;;3', 'no Gloria', ['missa']),
  ],
  fixedEntries: [{ monthDay: '07-07', file: 'Sancti/07-07' }],
});

describe('massNumbersShown', () => {
  it('option do : messe 1 montrée ; toutes les messes calculées, chacune son formulaire', () => {
    const planned = planTestMass('2026-07-07', multipleMasses('multiple3'));
    expect(planned.plan.shownMassNumber).toBe(1);
    expect(planned.plan.masses.map((mass) => [mass.massNumber, mass.choice, mass.file, mass.gloria])).toEqual(
      [
        [1, '1', 'Sancti/07-07', true],
        [2, '2', 'Sancti/07-07m2', false],
        [3, '3', 'Sancti/07-07', true],
      ],
    );
    expect(describeMassDecision(planned, 'massNumbersShown')).toEqual([
      { option: 'do', outcomes: { do: 'messe 1', 'choose-per-day': 'au choix' }, optionsDisagree: true },
    ]);
  });

  it('option choose-per-day : aucune messe imposée ; noms des messes de « celebranda aut »', () => {
    const rule = 'celebranda aut missa prima aut missa secunda';
    const overrides = { massNumbersShown: 'choose-per-day' };
    const planned = planTestMass('2026-07-07', multipleMasses(rule), { overrides });
    expect(planned.plan.shownMassNumber).toBeNull();
    expect(planned.plan.masses.map((mass) => mass.choice)).toEqual(['missa prima', 'missa secunda']);
  });

  it('une seule messe : non consultée', () => {
    const planned = planTestMass('2026-07-07', multipleMasses('Gloria'));
    expect(planned.plan.masses).toHaveLength(1);
    expect(planned.plan.shownMassNumber).toBe(1);
    expect(describeMassDecision(planned, 'massNumbersShown')).toEqual([]);
  });
});
