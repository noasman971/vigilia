// Point de décision sameClassConcurrence (désaccord, provisoire sur `preceding-day` ; CR n. 105, 112a, 112b) : deux jours
// de même classe. DO compare des nombres, et « Festum Domini » des deux côtés donne les Vêpres du lendemain (`hc` l.
// 1270-1274). Un seul soir de 2020-2050 : 1er juillet 2038. Titres et sections de remplissage.
import { describe, expect, it } from 'vitest';
import { commemoratedHeaders } from '../support/commemorations.ts';
import { describeHourDecision, NOT_CONSULTED } from '../support/hour-decisions.ts';
import { computeTestHour, saintsOf } from '../support/hour-office.ts';

const OUTCOMES = {
  do: 'Vêpres du lendemain, rien du jour',
  'preceding-day': 'Vêpres du jour, rien du lendemain',
};
const LORDS_FEAST = 'Festum Domini';

/** Jeudi 1er juillet 2038, puis vendredi, dans la semaine de la Fête-Dieu. */
function computeEvening(
  day: { readonly rank: number; readonly rule?: string },
  next: { readonly rank: number; readonly rule?: string },
  settings: Parameters<typeof computeTestHour>[3] = {},
) {
  const input = {
    headers: [
      ...commemoratedHeaders('Sancti/07-01', `S. Ficti;;Duplex;;${day.rank}`, day.rule, 'Ant 3'),
      ...commemoratedHeaders('Tempora/Pent02-5', `Festum fictum;;Duplex;;${next.rank}`, next.rule, 'Ant 1'),
    ],
    fixedEntries: saintsOf('Sancti/07-01'),
  };
  return computeTestHour('2038-07-01', 'vespers', input, settings);
}
const PRECEDING_DAY = { overrides: { sameClassConcurrence: 'preceding-day' } };
const FEASTS = [
  { rank: 6, rule: LORDS_FEAST },
  { rank: 6, rule: LORDS_FEAST },
] as const;

describe('sameClassConcurrence', () => {
  it('do : les Vêpres de la seconde fête du Seigneur, rien de la première', () => {
    const office = computeEvening(...FEASTS);
    expect(office).toMatchObject({ file: 'Tempora/Pent02-5', side: 1, concurrent: null, commemorations: [] });
    expect(describeHourDecision(office, 'sameClassConcurrence')).toEqual({
      traces: [{ option: 'do', outcomes: OUTCOMES, optionsDisagree: true }],
      rules: ['concurrence.sunday-or-lords-feast-next'],
    });
  });

  it('preceding-day : le jour garde ses Vêpres, rien de l’autre fête du Seigneur (n. 112a)', () => {
    const office = computeEvening(...FEASTS, PRECEDING_DAY);
    expect(office).toMatchObject({ file: 'Sancti/07-01', side: 3, concurrent: null, commemorations: [] });
    expect(describeHourDecision(office, 'sameClassConcurrence')).toEqual({
      traces: [{ option: 'preceding-day', outcomes: OUTCOMES, optionsDisagree: true }],
      rules: ['concurrence.same-class-lords-feasts'],
    });
  });

  it('preceding-day, une fête qui n’est pas du Seigneur : mémoire du lendemain (n. 105)', () => {
    // Nombres de même classe : 6 et 6,5. DO donne les Vêpres au plus haut.
    const [day, next] = [{ rank: 6 }, { rank: 6.5 }];
    expect(computeEvening(day, next)).toMatchObject({ file: 'Tempora/Pent02-5', side: 1 });
    const office = computeEvening(day, next, PRECEDING_DAY);
    expect(office).toMatchObject({
      file: 'Sancti/07-01',
      side: 3,
      commemorations: [{ file: 'Tempora/Pent02-5', origin: 'concurrent', side: 1 }],
    });
    expect(describeHourDecision(office, 'sameClassConcurrence').rules).toEqual([
      'concurrence.same-day-with-memory',
    ]);
  });

  it('réglage courant : preceding-day', () => {
    const office = computeEvening(...FEASTS, { policy: 'current' });
    expect(describeHourDecision(office, 'sameClassConcurrence').traces).toMatchObject([
      { option: 'preceding-day' },
    ]);
  });

  it('les options s’accordent quand DO garde déjà le jour', () => {
    const office = computeEvening({ rank: 6 }, { rank: 6 });
    expect(office.file).toBe('Sancti/07-01');
    expect(describeHourDecision(office, 'sameClassConcurrence').traces).toMatchObject([
      { option: 'do', optionsDisagree: false },
    ]);
  });

  it('non consultée : classes différentes, ou sous la IIe classe', () => {
    for (const [day, next] of [
      [{ rank: 5 }, { rank: 6 }],
      [{ rank: 6 }, { rank: 5, rule: LORDS_FEAST }],
      [{ rank: 3 }, { rank: 3 }],
    ] as const) {
      expect(describeHourDecision(computeEvening(day, next), 'sameClassConcurrence')).toEqual(NOT_CONSULTED);
    }
  });

  it('non consultée : veille de Noël, l’office d’une vigile finit quand la fête commence (n. 34)', () => {
    const office = computeTestHour('2026-12-24', 'vespers', {
      headers: [
        ...commemoratedHeaders('Sancti/12-24', 'Nativitas ficta;;Duplex I classis;;6.9'),
        ...commemoratedHeaders('Sancti/12-25', 'In Nativitate ficta;;Duplex I classis;;7'),
      ],
      fixedEntries: saintsOf('Sancti/12-24', 'Sancti/12-25'),
    });
    expect(office).toMatchObject({ file: 'Sancti/12-25', side: 1 });
    expect(describeHourDecision(office, 'sameClassConcurrence')).toEqual(NOT_CONSULTED);
  });
});
