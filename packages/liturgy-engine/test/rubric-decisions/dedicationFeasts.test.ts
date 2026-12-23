// Point de décision dedicationFeasts (lecture provisoire `all-dedications` ; VAR n. 60, CR n. 120a) :
// commun C8 gagnant. Option do : la marque « Festum Domini » de la [Rule] du gagnant (11-09 marquée,
// 11-18r non) ; all-dedications : toute dédicace est une fête du Seigneur. Blanc sous les deux options ;
// seule la règle citée change. 27 jours de désaccord en 2020-2050 (11-18r gagnant ; mesuré au lot P14).
import { describe, expect, it } from 'vitest';
import { computeTestColorDay, describeColorDecision, describeColors } from '../support/color.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

const OTHER_FEAST = { do: 'autre fête', 'all-dedications': 'fête du Seigneur' };
const LORDS_FEAST = { do: 'fête du Seigneur', 'all-dedications': 'fête du Seigneur' };

/** Dédicace fictive du 18 novembre, avec ou sans la marque. */
function dedication(rule: string) {
  return {
    headers: officeHeaders('Sancti/11-18r', 'Festum fictum;;Duplex;;3;;vide C8', rule),
    fixedEntries: [{ monthDay: '11-18', file: 'Sancti/11-18r' }],
  };
}

describe('dedicationFeasts', () => {
  it('option do : dédicace non marquée, autre fête ; blanc par la règle propre à DO', () => {
    const day = computeTestColorDay('2026-11-18', dedication('vide C8;'));
    expect(describeColors(day)).toEqual(['white', 'white']);
    expect(describeColorDecision(day, 'dedicationFeasts')).toEqual({
      office: [{ option: 'do', outcomes: OTHER_FEAST, optionsDisagree: true }],
      mass: [{ option: 'do', outcomes: OTHER_FEAST, optionsDisagree: true }],
    });
    expect(day.office.color?.ruleId).toBe('color.divinum-officium-title');
  });

  it('réglage courant (all-dedications) : fête du Seigneur, blanc (n. 120a)', () => {
    const day = computeTestColorDay('2026-11-18', dedication('vide C8;'), { policy: 'current' });
    expect(describeColors(day)).toEqual(['white', 'white']);
    expect(day.office.color?.ruleId).toBe('color.lords-feast');
    expect(day.mass.plan.masses[0]?.color?.ruleId).toBe('color.lords-feast');
  });

  it('dédicace marquée « Festum Domini » : fête du Seigneur sous les deux options', () => {
    const day = computeTestColorDay('2026-11-18', dedication('ex C8;\nFestum Domini'));
    expect(describeColorDecision(day, 'dedicationFeasts').office).toEqual([
      { option: 'do', outcomes: LORDS_FEAST, optionsDisagree: false },
    ]);
    expect(day.office.color?.ruleId).toBe('color.lords-feast');
  });

  it('autre commun : non consultée', () => {
    const day = computeTestColorDay('2026-11-18', {
      headers: officeHeaders('Sancti/11-18r', 'Festum fictum;;Duplex;;3;;vide C4'),
      fixedEntries: [{ monthDay: '11-18', file: 'Sancti/11-18r' }],
    });
    expect(describeColorDecision(day, 'dedicationFeasts')).toEqual({ office: [], mass: [] });
  });
});
