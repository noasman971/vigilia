// Point de décision adventPreface (lecture provisoire `trinity-or-common` ; CR n. 482, 494b, 498) : DO
// dit une préface de l'Avent (`Adv`, l. 1110) ; le missel de 1962 n'en a pas : Trinité le dimanche,
// commune en semaine. Consultée seulement si la chaîne de DO arrive à la branche de l'Avent.
import { describe, expect, it } from 'vitest';
import { officeHeaders } from '../support/liturgical-day.ts';
import { describeMassDecision, planTestMass, readFirstMass } from '../support/mass-plan.ts';

const advent = (file: string, rank: string, rule?: string) => ({ headers: officeHeaders(file, rank, rule) });

describe('adventPreface', () => {
  it('férie de l’Avent : Adv sous do, commune sous la lecture écrite', () => {
    const input = advent('Tempora/Adv1-2', 'Feria;;Feria;;1');
    const planned = planTestMass('2026-12-01', input);
    expect(readFirstMass(planned).preface).toBe('Adv');
    expect(describeMassDecision(planned, 'adventPreface')).toEqual([
      { option: 'do', outcomes: { do: 'Adv', 'trinity-or-common': 'Communis' }, optionsDisagree: true },
    ]);
    expect(readFirstMass(planTestMass('2026-12-01', input, { policy: 'current' })).preface).toBe('Communis');
  });

  it('dimanche de l’Avent : Trinité sous la lecture écrite', () => {
    const input = advent('Tempora/Adv1-0', 'Dominica I Adventus;;Semiduplex Dominica I classis;;6');
    const planned = planTestMass('2026-11-29', input, { policy: 'current' });
    expect(readFirstMass(planned).preface).toBe('Trinitate');
    expect(describeMassDecision(planned, 'adventPreface')).toEqual([
      {
        option: 'trinity-or-common',
        outcomes: { do: 'Adv', 'trinity-or-common': 'Trinitate' },
        optionsDisagree: true,
      },
    ]);
  });

  it('préface propre dans l’Avent : non consultée', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Adv2-2', 'Feria;;Feria;;1'),
        ...officeHeaders(
          'Sancti/12-08',
          'Festum fictum;;Duplex I classis;;6.5',
          'Gloria\nCredo\nPrefatio=Maria',
        ),
      ],
      fixedEntries: [{ monthDay: '12-08', file: 'Sancti/12-08' }],
    };
    const planned = planTestMass('2026-12-08', input);
    expect(readFirstMass(planned).preface).toBe('Maria');
    expect(describeMassDecision(planned, 'adventPreface')).toEqual([]);
  });
});
