// Point de décision commemorationOrder (lecture provisoire `precedence-table` ; CR n. 113, 114) : deux
// mémoires candidates ou plus. Option do : clés de DO (Laudes : 10000 − 1000 × rang + indice) ; option
// precedence-table : mémoire du temps d'abord, puis le numéro du tableau n. 91. Aucun désaccord en
// 2020-2050 (mesuré) : férie et saint fictifs (instantané de test), le saint de rang 2.5 passant, par
// sa clé, devant la férie de rang 2.2 que l'occurrence a mise en tête.
import { describe, expect, it } from 'vitest';
import { commemoratedHeaders, computeTestCommemorations } from '../support/commemorations.ts';
import { describeDayDecision } from '../support/liturgical-day.ts';

const INPUT = {
  headers: [
    ...commemoratedHeaders('Tempora/Pent06-2', 'Feria ficta;;Feria major;;2.2'),
    ...commemoratedHeaders('Sancti/07-07', 'Festum fictum;;Duplex;;3;;vide C4'),
    ...commemoratedHeaders('Sancti/07-07a', 'Commemoratio ficta;;Semiduplex;;2.5;;vide C2'),
  ],
  fixedEntries: ['Sancti/07-07', 'Sancti/07-07a'].map((file) => ({ monthDay: '07-07', file })),
};
const DO_ORDER = ['Sancti/07-07a', 'Tempora/Pent06-2'];
const OUTCOMES = { do: DO_ORDER.join(', '), 'precedence-table': [...DO_ORDER].reverse().join(', ') };

describe('commemorationOrder', () => {
  it('Laudes, option do : ordre des clés', () => {
    const day = computeTestCommemorations('2026-07-07', INPUT);
    expect(day.said).toEqual(DO_ORDER);
    expect(describeDayDecision(day, 'commemorationOrder')).toEqual([
      { option: 'do', outcomes: OUTCOMES, optionsDisagree: true },
    ]);
  });

  it('Laudes, réglage courant (precedence-table) : la mémoire du temps d’abord', () => {
    const day = computeTestCommemorations('2026-07-07', INPUT, { policy: 'current' });
    expect(day.said).toEqual([...DO_ORDER].reverse());
  });

  it('une seule mémoire candidate : non consultée', () => {
    const input = { ...INPUT, fixedEntries: INPUT.fixedEntries.slice(0, 1) };
    const day = computeTestCommemorations('2026-07-07', input);
    expect(day.said).toEqual(['Tempora/Pent06-2']);
    expect(describeDayDecision(day, 'commemorationOrder')).toEqual([]);
  });
});
