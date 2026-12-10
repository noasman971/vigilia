// Point de décision commemorationCountLowerClasses (latente, lecture provisoire `two` ; CR n. 111d) : jour
// de IIIe classe à trois mémoires. Option do : Laudes les gardent toutes, la messe garde les trois
// premières insérées (plafond de `setcc`) ; option two : les deux premières selon l'ordre. Aucun cas en
// 2020-2050 (mesuré) : saints fictifs (instantané de test).
import { describe, expect, it } from 'vitest';
import { commemoratedHeaders, computeTestCommemorations } from '../support/commemorations.ts';
import { describeDayDecision, officeHeaders } from '../support/liturgical-day.ts';

const SIMPLE = 'Commemoratio ficta;;Simplex;;1.1;;vide C2';
const INPUT = {
  headers: [
    ...officeHeaders('Tempora/Pent06-2', 'Feria;;Feria;;1'),
    ...commemoratedHeaders('Sancti/07-07', 'Festum fictum;;Duplex;;3;;vide C4'),
    ...commemoratedHeaders('Sancti/07-07a', SIMPLE),
    ...commemoratedHeaders('Sancti/07-07b', SIMPLE),
    ...commemoratedHeaders('Sancti/07-07c', SIMPLE),
  ],
  fixedEntries: ['Sancti/07-07', 'Sancti/07-07a', 'Sancti/07-07b', 'Sancti/07-07c'].map((file) => ({
    monthDay: '07-07',
    file,
  })),
};
const ALL = ['Sancti/07-07a', 'Sancti/07-07b', 'Sancti/07-07c'];
const OUTCOMES = { do: ALL.join(', '), two: ALL.slice(0, 2).join(', ') };

describe('commemorationCountLowerClasses', () => {
  it.each(['horas', 'missa'] as const)('%s, option do : les trois mémoires', (domain) => {
    const day = computeTestCommemorations('2026-07-07', INPUT, { domain });
    expect(day.said).toEqual(ALL);
    expect(describeDayDecision(day, 'commemorationCountLowerClasses')).toEqual([
      { option: 'do', outcomes: OUTCOMES, optionsDisagree: true },
    ]);
  });

  it.each(['horas', 'missa'] as const)('%s, réglage courant (two) : les deux premières', (domain) => {
    const day = computeTestCommemorations('2026-07-07', INPUT, { domain, policy: 'current' });
    expect(day.said).toEqual(ALL.slice(0, 2));
  });

  it('deux mémoires : non consultée', () => {
    const input = { ...INPUT, fixedEntries: INPUT.fixedEntries.slice(0, 3) };
    const day = computeTestCommemorations('2026-07-07', input, { domain: 'missa' });
    expect(day.said).toEqual(ALL.slice(0, 2));
    expect(describeDayDecision(day, 'commemorationCountLowerClasses')).toEqual([]);
  });
});
