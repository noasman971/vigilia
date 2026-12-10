// Point de décision massCommemorationLimitChoice (lecture provisoire `first-by-order` ; CR n. 111b, 111c,
// 113) : jour de IIe classe à la messe, deux mémoires candidates, une seule admise. Option do : la
// première insérée (`setcc`) ; option first-by-order : la première selon l'ordre (clés de DO ici). Aucun
// désaccord en 2020-2050 (mesuré) : saints fictifs (instantané de test), une mémoire simple insérée avant
// un saint de rang 3 (clé 80 contre 35). Du 25 au 31 décembre, l'option do ne limite pas (nooctnat, pr
// l. 395-399) ; first-by-order limite aussi (n. 111c ne fait pas d'exception ; relecture de P11).
import { describe, expect, it } from 'vitest';
import { commemoratedHeaders, computeTestCommemorations } from '../support/commemorations.ts';
import { describeDayDecision, listRuleIds, officeHeaders } from '../support/liturgical-day.ts';

const INPUT = {
  headers: [
    ...officeHeaders('Tempora/Pent06-2', 'Feria;;Feria;;1'),
    ...commemoratedHeaders('Sancti/07-07', 'Festum fictum;;Duplex II classis;;5.1;;vide C4'),
    ...commemoratedHeaders('Sancti/07-07a', 'Commemoratio ficta;;Simplex;;1.1;;vide C2'),
    ...commemoratedHeaders('Sancti/07-07b', 'Commemoratio ficta;;Duplex;;3;;vide C2'),
  ],
  fixedEntries: ['Sancti/07-07', 'Sancti/07-07a', 'Sancti/07-07b'].map((file) => ({
    monthDay: '07-07',
    file,
  })),
};
const OUTCOMES = { do: 'Sancti/07-07a', 'first-by-order': 'Sancti/07-07b' };

describe('massCommemorationLimitChoice', () => {
  it('messe, option do : la première insérée', () => {
    const day = computeTestCommemorations('2026-07-07', INPUT, { domain: 'missa' });
    expect(day.said).toEqual(['Sancti/07-07a']);
    expect(describeDayDecision(day, 'massCommemorationLimitChoice')).toEqual([
      { option: 'do', outcomes: OUTCOMES, optionsDisagree: true },
    ]);
  });

  it('messe, réglage courant (first-by-order) : la première selon l’ordre', () => {
    const day = computeTestCommemorations('2026-07-07', INPUT, { domain: 'missa', policy: 'current' });
    expect(day.said).toEqual(['Sancti/07-07b']);
  });

  it('Laudes : la première selon les clés, non consultée', () => {
    const day = computeTestCommemorations('2026-07-07', INPUT);
    expect(day.said).toEqual(['Sancti/07-07b']);
    expect(describeDayDecision(day, 'massCommemorationLimitChoice')).toEqual([]);
  });

  it('29 décembre, IIe classe, deux candidates : option do sans limite (nooctnat) ; first-by-order : une', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Nat29', 'Die quinta infra octavam;;Semiduplex;;5'),
        ...commemoratedHeaders('Sancti/12-29', 'Festum fictum;;Duplex II classis;;5.1;;vide C4'),
        ...commemoratedHeaders('Sancti/12-29a', 'Commemoratio ficta;;Simplex;;1.1;;vide C2'),
        ...commemoratedHeaders('Sancti/12-29b', 'Commemoratio ficta;;Duplex;;3;;vide C2'),
      ],
      fixedEntries: ['Sancti/12-29', 'Sancti/12-29a', 'Sancti/12-29b'].map((file) => ({
        monthDay: '12-29',
        file,
      })),
    };
    const fidelity = computeTestCommemorations('2026-12-29', input, { domain: 'missa' });
    expect(fidelity.day.precedence.winnerFile).toBe('Sancti/12-29');
    expect(fidelity.said).toEqual(['Sancti/12-29b', 'Sancti/12-29a']);
    expect(describeDayDecision(fidelity, 'massCommemorationLimitChoice')).toEqual([
      {
        option: 'do',
        outcomes: { do: 'Sancti/12-29a, Sancti/12-29b', 'first-by-order': 'Sancti/12-29b' },
        optionsDisagree: true,
      },
    ]);
    expect(listRuleIds(fidelity)).toContain('commemorations.christmas-octave-mass');
    const current = computeTestCommemorations('2026-12-29', input, { domain: 'missa', policy: 'current' });
    expect(current.said).toEqual(['Sancti/12-29b']);
    expect(listRuleIds(current)).toContain('commemorations.second-class-limit');
  });
});
