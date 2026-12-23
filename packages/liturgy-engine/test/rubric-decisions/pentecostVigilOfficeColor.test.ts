// Point de décision pentecostVigilOfficeColor (lecture provisoire `white-until-mass` ; CR n. 119b, 123),
// séparé de dayColorSource à la relecture de P14 : office de la vigile de la Pentecôte. Option do : rouge,
// couleur que DO tire du titre ; white-until-mass : blanc avant la messe (Laudes), rouge depuis, avec les
// deux parties. La messe, rouge (n. 123), ne la consulte pas. 31 jours en 2020-2050.
import { describe, expect, it } from 'vitest';
import { computeTestColorDay, describeColorDecision, describeColors } from '../support/color.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

/** Vigile de la Pentecôte 2026, seule gagnante. */
function pentecostVigil(policy: 'divinum-officium' | 'current') {
  const input = { headers: officeHeaders('Tempora/Pasc6-6', ';;Duplex I classis;;6.9') };
  return computeTestColorDay('2026-05-23', input, { policy });
}

const OUTCOMES = {
  do: 'rouge',
  'white-until-mass': 'blanc (heures avant la messe : blanc ; heures depuis la messe : rouge)',
};

describe('pentecostVigilOfficeColor', () => {
  it('option do : office rouge, sans parties ; messe rouge, sans décision', () => {
    const day = pentecostVigil('divinum-officium');
    expect(describeColors(day)).toEqual(['red', 'red']);
    expect(day.office.color).toMatchObject({ ruleId: 'color.divinum-officium-title', parts: [] });
    expect(describeColorDecision(day, 'pentecostVigilOfficeColor')).toEqual({
      office: [{ option: 'do', outcomes: OUTCOMES, optionsDisagree: true }],
      mass: [],
    });
  });

  it('réglage courant (white-until-mass) : blanc avant la messe, rouge depuis (n. 119b, 123)', () => {
    const day = pentecostVigil('current');
    expect(describeColors(day)).toEqual(['white', 'red']);
    expect(day.office.color).toMatchObject({ color: 'white', ruleId: 'color.pentecost-vigil-office' });
    expect(day.office.color?.parts.map((item) => [item.part, item.color])).toEqual([
      ['hours-before-mass', 'white'],
      ['hours-from-mass', 'red'],
    ]);
    expect(day.office.explanation.steps.at(-1)?.decision?.decisionId).toBe('pentecostVigilOfficeColor');
  });

  it('dimanche de la Pentecôte : rouge, non consultée', () => {
    const day = computeTestColorDay('2026-05-24', {
      headers: officeHeaders('Tempora/Pasc7-0', ';;Duplex I classis;;7'),
    });
    expect(describeColors(day)).toEqual(['red', 'red']);
    expect(describeColorDecision(day, 'pentecostVigilOfficeColor')).toEqual({ office: [], mass: [] });
  });
});
