// Point de décision credoThirdClassMarianFeasts (lecture provisoire `no-credo` ; CR n. 475c, 476) : Credo
// aux fêtes de IIIe classe de la Vierge du 11 février et du 12 septembre, que les données de DO marquent
// « Credo ». Option do : Credo ; option no-credo : pas de Credo (fêtes de IIIe classe).
import { describe, expect, it } from 'vitest';
import { officeHeaders } from '../support/liturgical-day.ts';
import { describeMassDecision, planTestMass, readFirstMass } from '../support/mass-plan.ts';

const feast = (monthDay: string) => ({
  headers: [
    ...officeHeaders(
      `Sancti/${monthDay}`,
      'Festum B. Mariæ Virginis fictum;;Duplex;;3;;ex C11',
      'Gloria\nCredo',
    ),
  ],
  fixedEntries: [{ monthDay, file: `Sancti/${monthDay}` }],
});
const OUTCOMES = { do: 'Credo', 'no-credo': 'sans Credo' };

describe('credoThirdClassMarianFeasts', () => {
  it.each([
    ['11 février', '2026-02-11', '02-11'],
    ['12 septembre', '2025-09-12', '09-12'],
  ])('%s : Credo sous do, omis sous no-credo', (_, date, monthDay) => {
    const planned = planTestMass(date, feast(monthDay));
    expect(readFirstMass(planned).credo).toBe(true);
    expect(describeMassDecision(planned, 'credoThirdClassMarianFeasts')).toEqual([
      { option: 'do', outcomes: OUTCOMES, optionsDisagree: true },
    ]);
    expect(readFirstMass(planTestMass(date, feast(monthDay), { policy: 'current' })).credo).toBe(false);
  });

  it('autre fête de IIIe classe : non consultée', () => {
    const planned = planTestMass('2026-02-12', feast('02-12'));
    expect(describeMassDecision(planned, 'credoThirdClassMarianFeasts')).toEqual([]);
  });

  it('11 février de Ire classe (rang 6) : non consultée (relecture de P12)', () => {
    const input = {
      headers: [
        ...officeHeaders(
          'Sancti/02-11',
          'Festum B. Mariæ Virginis fictum;;Duplex I classis;;6;;ex C11',
          'Gloria\nCredo',
        ),
      ],
      fixedEntries: [{ monthDay: '02-11', file: 'Sancti/02-11' }],
    };
    const planned = planTestMass('2026-02-11', input);
    expect(describeMassDecision(planned, 'credoThirdClassMarianFeasts')).toEqual([]);
  });
});
