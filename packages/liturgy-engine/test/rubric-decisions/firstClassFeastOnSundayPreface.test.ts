// Point de décision firstClassFeastOnSundayPreface (en attente ; réglage do ; CR n. 482, 494b, 498) :
// fête de Ire classe du sanctoral un dimanche, sans préface propre (Toussaint 2026). DO dit la préface de
// la Trinité, par la mémoire du dimanche (`Prefatio=Trinitate` de sa règle) ou par la branche du
// dimanche ; l'option common dit la préface commune.
import { describe, expect, it } from 'vitest';
import { officeHeaders } from '../support/liturgical-day.ts';
import { describeMassDecision, planTestMass, readFirstMass } from '../support/mass-plan.ts';

const allSaints = (sundayRule: string) => ({
  headers: [
    ...officeHeaders('Tempora/Pent23-0', 'Dominica XXIII;;Semiduplex Dominica minor;;5', sundayRule),
    ...officeHeaders('Sancti/11-01', 'Festum fictum;;Duplex I classis;;6.4;;vide C3', 'Gloria\nCredo'),
  ],
  fixedEntries: [{ monthDay: '11-01', file: 'Sancti/11-01' }],
});
const OUTCOMES = { do: 'Trinitate', common: 'Communis' };

describe('firstClassFeastOnSundayPreface', () => {
  it('dimanche commémoré à préface de la Trinité : Trinité sous do, commune sous common', () => {
    const input = allSaints('Gloria\nCredo\nPrefatio=Trinitate');
    const planned = planTestMass('2026-11-01', input);
    expect(readFirstMass(planned).preface).toBe('Trinitate');
    expect(describeMassDecision(planned, 'firstClassFeastOnSundayPreface')).toEqual([
      { option: 'do', outcomes: OUTCOMES, optionsDisagree: true },
    ]);
    const overrides = { firstClassFeastOnSundayPreface: 'common' };
    expect(readFirstMass(planTestMass('2026-11-01', input, { overrides })).preface).toBe('Communis');
  });

  it('dimanche sans préface dans sa règle : branche du dimanche, même décision', () => {
    const planned = planTestMass('2026-11-01', allSaints('Gloria\nCredo'));
    expect(describeMassDecision(planned, 'firstClassFeastOnSundayPreface')).toEqual([
      { option: 'do', outcomes: OUTCOMES, optionsDisagree: true },
    ]);
  });

  it('même fête un lundi, ou fête à préface propre un dimanche : non consultée', () => {
    const monday = {
      headers: [
        ...officeHeaders('Sancti/11-01', 'Festum fictum;;Duplex I classis;;6.4;;vide C3', 'Gloria\nCredo'),
      ],
      fixedEntries: [{ monthDay: '11-01', file: 'Sancti/11-01' }],
    };
    expect(
      describeMassDecision(planTestMass('2027-11-01', monday), 'firstClassFeastOnSundayPreface'),
    ).toEqual([]);
    const proper = allSaints('Gloria\nCredo\nPrefatio=Trinitate');
    const withProper = {
      ...proper,
      headers: [
        ...proper.headers.filter((header) => header.file !== 'Sancti/11-01'),
        ...officeHeaders(
          'Sancti/11-01',
          'Festum fictum;;Duplex I classis;;6.4',
          'Gloria\nCredo\nPrefatio=Apostolis',
        ),
      ],
    };
    const planned = planTestMass('2026-11-01', withProper);
    expect(readFirstMass(planned).preface).toBe('Apostolis');
    expect(describeMassDecision(planned, 'firstClassFeastOnSundayPreface')).toEqual([]);
  });

  it('fête à préface propre de la Trinité un dimanche : la Trinité est la sienne, non consultée', () => {
    const own = {
      headers: [
        ...officeHeaders('Tempora/Pent23-0', 'Dominica XXIII;;Semiduplex Dominica minor;;5', 'Gloria\nCredo'),
        ...officeHeaders(
          'Sancti/11-01',
          'Festum fictum;;Duplex I classis;;6.4',
          'Gloria\nCredo\nPrefatio=Trinitate',
        ),
      ],
      fixedEntries: [{ monthDay: '11-01', file: 'Sancti/11-01' }],
    };
    const planned = planTestMass('2026-11-01', own);
    expect(readFirstMass(planned).preface).toBe('Trinitate');
    expect(describeMassDecision(planned, 'firstClassFeastOnSundayPreface')).toEqual([]);
  });
});
