// Point de décision pentecostVigilHancIgitur (en attente ; réglage do ; CR n. 501) : Hanc igitur propre
// de la Pentecôte à la messe de la vigile. DO le dit du jour de Pâques et de la Pentecôte et de leurs
// semaines (`Pasc[07]`, l. 1186-1192), pas à la vigile ; option from-vigil : dès la vigile. Le
// Communicantes de la Pentecôte, lui, est dit à la vigile chez DO (l. 1177). Consultée chaque vigile de la
// Pentecôte (31 en 2020-2050, mesuré).
import { describe, expect, it } from 'vitest';
import { officeHeaders } from '../support/liturgical-day.ts';
import { describeMassDecision, planTestMass, readFirstMass } from '../support/mass-plan.ts';

const VIGIL = {
  headers: officeHeaders('Tempora/Pasc6-6', 'Sabbato in Vigilia Pentecostes;;Semiduplex;;5', 'no Credo'),
};

describe('pentecostVigilHancIgitur', () => {
  it('vigile : Hanc igitur ordinaire sous do, H-Pent sous from-vigil ; Communicantes de la Pentecôte', () => {
    const planned = planTestMass('2026-05-23', VIGIL);
    const mass = readFirstMass(planned);
    expect(mass.communicantes).toBe('C-Pent1962');
    expect(mass.hancIgitur).toBeNull();
    expect(describeMassDecision(planned, 'pentecostVigilHancIgitur')).toEqual([
      { option: 'do', outcomes: { do: 'ordinaire', 'from-vigil': 'H-Pent' }, optionsDisagree: true },
    ]);
    const overrides = { pentecostVigilHancIgitur: 'from-vigil' };
    expect(readFirstMass(planTestMass('2026-05-23', VIGIL, { overrides })).hancIgitur).toBe('H-Pent');
  });

  it('dimanche de la Pentecôte : H-Pent pour toutes les options, non consultée', () => {
    const planned = planTestMass('2026-05-24', {
      headers: officeHeaders('Tempora/Pasc7-0', 'Dominica Pentecostes;;Duplex I classis;;7', 'Gloria\nCredo'),
    });
    expect(readFirstMass(planned).hancIgitur).toBe('H-Pent');
    expect(describeMassDecision(planned, 'pentecostVigilHancIgitur')).toEqual([]);
  });
});
