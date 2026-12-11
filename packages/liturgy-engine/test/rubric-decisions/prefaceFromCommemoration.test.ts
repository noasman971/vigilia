// Point de décision prefaceFromCommemoration (lecture provisoire `never` ; CR n. 482, 483) : DO donne à
// la messe la préface propre d'une mémoire (`Prefatio=…` de sa règle, l. 1092-1104 ; ici la Vierge du
// Carmel, simple en 1960, sous une férie, comme le 16 juillet 2020). Option never : préface de la messe
// du jour seule.
import { describe, expect, it } from 'vitest';
import { officeHeaders } from '../support/liturgical-day.ts';
import { describeMassDecision, planTestMass, readFirstMass } from '../support/mass-plan.ts';

const INPUT = {
  headers: [
    ...officeHeaders('Tempora/Pent06-4', 'Feria;;Feria;;1'),
    ...officeHeaders(
      'Sancti/07-16',
      'Festum B. Mariæ Virginis fictum;;Simplex;;1.1;;vide C11',
      'Gloria\nPrefatio=Maria=Commemoratione;',
    ),
  ],
  fixedEntries: [{ monthDay: '07-16', file: 'Sancti/07-16' }],
};

describe('prefaceFromCommemoration', () => {
  it('mémoire à préface propre : préface de la mémoire sous do, commune sous never', () => {
    const planned = planTestMass('2020-07-16', INPUT);
    const mass = planned.plan.masses[0]!;
    expect(mass.file).toBe('Tempora/Pent06-4');
    expect(mass.preface).toBe('Maria');
    expect(describeMassDecision(planned, 'prefaceFromCommemoration')).toEqual([
      { option: 'do', outcomes: { do: 'Maria', never: 'Communis' }, optionsDisagree: true },
    ]);
    expect(readFirstMass(planTestMass('2020-07-16', INPUT, { policy: 'current' })).preface).toBe('Communis');
  });

  it('préface de la mémoire absente de Ordo/Prefationes : clé nulle, trace « aucune »', () => {
    const input = {
      ...INPUT,
      headers: [
        ...INPUT.headers.filter((header) => header.file !== 'Sancti/07-16'),
        ...officeHeaders(
          'Sancti/07-16',
          'Festum B. Mariæ Virginis fictum;;Simplex;;1.1;;vide C11',
          'Gloria\nPrefatio=Inexistens=Commemoratione;',
        ),
      ],
    };
    const planned = planTestMass('2020-07-16', input);
    expect(readFirstMass(planned).preface).toBeNull();
    const outcomes = { do: 'aucune (Inexistens absente)', never: 'Communis' };
    expect(describeMassDecision(planned, 'prefaceFromCommemoration')).toEqual([
      { option: 'do', outcomes, optionsDisagree: true },
    ]);
    const step = planned.steps.find((candidate) => candidate.ruleId === 'mass.preface');
    expect(step?.parameters).toEqual({ mass: 1, name: 'aucune (Inexistens absente)' });
  });

  it('préface propre de la messe du jour : la mémoire n’est pas lue, non consultée', () => {
    const input = {
      ...INPUT,
      headers: [
        ...officeHeaders('Tempora/Pent06-4', 'Feria;;Feria;;1', 'Prefatio=Cord'),
        ...INPUT.headers.filter((header) => header.file !== 'Tempora/Pent06-4'),
      ],
    };
    const planned = planTestMass('2020-07-16', input);
    expect(readFirstMass(planned).preface).toBe('Cord');
    expect(describeMassDecision(planned, 'prefaceFromCommemoration')).toEqual([]);
  });

  it('préface dans la règle du commun (l. 1092) : la mémoire n’est pas lue, non consultée', () => {
    const input = {
      ...INPUT,
      headers: [
        ...officeHeaders('Tempora/Pent06-4', 'Feria;;Feria;;1;;ex C5'),
        ...officeHeaders('Commune/C5', 'Commune fictum;;Duplex;;3', 'Prefatio=Apostolis'),
        ...INPUT.headers.filter((header) => header.file !== 'Tempora/Pent06-4'),
      ],
    };
    const planned = planTestMass('2020-07-16', input);
    expect(readFirstMass(planned).preface).toBe('Apostolis');
    expect(describeMassDecision(planned, 'prefaceFromCommemoration')).toEqual([]);
  });
});
