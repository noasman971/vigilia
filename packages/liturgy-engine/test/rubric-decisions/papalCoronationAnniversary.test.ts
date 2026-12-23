// Point de décision papalCoronationAnniversary (lecture provisoire `configured` ; CR n. 91, 449, 450) :
// oraison du couronnement. Option do : chaque 18 mai, sans test du jour. Options écrites : à toutes les
// messes sauf celles des défunts, omise un jour des n° 1, 2, 3 ou 8 du tableau n. 91, renvoyée au premier
// jour suivant non empêché ; `may-18-with-impediments` garde le 18 mai, `configured` lit le jour dans le
// réglage papalCoronation (omise sans lui). Nom du pape : celui du réglage popeName sous chaque option
// (DO : réglage « Pope » ; relecture de P12, second tour), « N. » sans lui ; deux formes (relecture de
// P13). Consultée seulement si une option dit l'oraison. En 2020-2050 : chaque 18 mai, et le 19 mai
// 2023, 2034, 2045 (Ascension le 18 ; mesuré).
import { describe, expect, it } from 'vitest';
import { officeHeaders } from '../support/liturgical-day.ts';
import { describeMassDecision, planTestMass, readFirstMass } from '../support/mass-plan.ts';

/** 2023 : Ascension le jeudi 18 mai (n° 3), férie le 19, fête de IIIe classe fictive le 18. */
const INPUT = {
  headers: [
    ...officeHeaders('Tempora/Pasc5-4', 'In Ascensione Domini;;Duplex I classis;;6.5'),
    ...officeHeaders('Tempora/Pasc5-5', 'Feria;;Feria;;1'),
    ...officeHeaders('Tempora/Pasc5-6', 'Feria;;Feria;;1'),
    ...officeHeaders('Sancti/05-18', 'Festum fictum;;Duplex;;3'),
  ],
  fixedEntries: [{ monthDay: '05-18', file: 'Sancti/05-18' }],
};

const OMITTED_BY_IMPEDIMENT = { do: 'dite (N.)', 'may-18-with-impediments': 'omise', configured: 'omise' };
const TRANSFERRED = { do: 'omise', 'may-18-with-impediments': 'dite (N.)', configured: 'omise' };

describe('papalCoronationAnniversary', () => {
  it('18 mai empêché (Ascension, n° 3) : DO dit l’oraison, les options écrites l’omettent', () => {
    const planned = planTestMass('2023-05-18', INPUT);
    expect(planned.plan.day.precedenceSlot).toBe(3);
    expect(readFirstMass(planned).coronation).toEqual({ popeName: null });
    expect(describeMassDecision(planned, 'papalCoronationAnniversary')).toEqual([
      { option: 'do', outcomes: OMITTED_BY_IMPEDIMENT, optionsDisagree: true },
    ]);
    const current = planTestMass('2023-05-18', INPUT, { policy: 'current' });
    expect(readFirstMass(current).coronation).toBeNull();
  });

  it('19 mai : renvoi de n. 450 sous may-18-with-impediments ; DO ne dit rien', () => {
    const planned = planTestMass('2023-05-19', INPUT);
    expect(readFirstMass(planned).coronation).toBeNull();
    expect(describeMassDecision(planned, 'papalCoronationAnniversary')).toEqual([
      { option: 'do', outcomes: TRANSFERRED, optionsDisagree: true },
    ]);
    const overrides = { papalCoronationAnniversary: 'may-18-with-impediments' };
    expect(readFirstMass(planTestMass('2023-05-19', INPUT, { overrides })).coronation).toEqual({
      popeName: null,
    });
  });

  it('20 mai : le 19 n’était pas empêché, rien à renvoyer ; non consultée', () => {
    const planned = planTestMass('2023-05-20', INPUT);
    expect(readFirstMass(planned).coronation).toBeNull();
    expect(describeMassDecision(planned, 'papalCoronationAnniversary')).toEqual([]);
  });

  it('18 mai libre : dite sous do et may-18-with-impediments ; configured sans réglage l’omet', () => {
    const planned = planTestMass('2026-05-18', {
      headers: [...officeHeaders('Sancti/05-18', 'Festum fictum;;Duplex;;3')],
      fixedEntries: INPUT.fixedEntries,
    });
    expect(describeMassDecision(planned, 'papalCoronationAnniversary')).toEqual([
      {
        option: 'do',
        outcomes: { do: 'dite (N.)', 'may-18-with-impediments': 'dite (N.)', configured: 'omise' },
        optionsDisagree: true,
      },
    ]);
  });

  it('nom du réglage popeName sous chaque option, quelle que soit la date (DO : réglage « Pope »)', () => {
    const papalCoronation = { month: 3, day: 12 };
    const popeName = { accusative: 'Pium', ablative: 'Pio' };
    const input = {
      headers: [...officeHeaders('Sancti/05-18', 'Festum fictum;;Duplex;;3')],
      fixedEntries: INPUT.fixedEntries,
    };
    const planned = planTestMass('2026-05-18', input, { papalCoronation, popeName });
    expect(readFirstMass(planned).coronation).toEqual({ popeName });
    expect(describeMassDecision(planned, 'papalCoronationAnniversary')).toEqual([
      {
        option: 'do',
        outcomes: { do: 'dite (Pium)', 'may-18-with-impediments': 'dite (Pium)', configured: 'omise' },
        optionsDisagree: true,
      },
    ]);
    const overrides = { papalCoronationAnniversary: 'may-18-with-impediments' };
    const may18 = planTestMass('2026-05-18', input, { overrides, popeName });
    expect(readFirstMass(may18).coronation).toEqual({ popeName });
  });

  it('configured : jour du réglage papalCoronation, nom du réglage popeName ; messe des défunts exclue', () => {
    const papalCoronation = { month: 3, day: 12 };
    const popeName = { accusative: '  Leonem  ', ablative: 'Leone' };
    const planned = planTestMass('2026-03-12', {}, { policy: 'current', papalCoronation, popeName });
    expect(readFirstMass(planned).coronation).toEqual({
      popeName: { accusative: 'Leonem', ablative: 'Leone' },
    });
    expect(describeMassDecision(planned, 'papalCoronationAnniversary')).toEqual([
      {
        option: 'configured',
        outcomes: { do: 'omise', 'may-18-with-impediments': 'omise', configured: 'dite (Leonem)' },
        optionsDisagree: true,
      },
    ]);
    const requiem = {
      headers: [...officeHeaders('Sancti/03-12', 'Missa Defunctorum ficta;;Duplex;;3')],
      fixedEntries: [{ monthDay: '03-12', file: 'Sancti/03-12' }],
    };
    const withRequiem = planTestMass('2026-03-12', requiem, { policy: 'current', papalCoronation, popeName });
    expect(readFirstMass(withRequiem).coronation).toBeNull();
    expect(describeMassDecision(withRequiem, 'papalCoronationAnniversary')).toEqual([]);
  });
});
