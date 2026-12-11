// Point de décision ascensionVigilMassRank (latente, lecture provisoire `feast` ; CR n. 91) : à la messe,
// la vigile de l'Ascension (`Pasc5-3`, rang 5) à égalité avec une fête de IIe classe. Option do : le
// temporal (comparaison stricte de DO) ; option feast : la fête. À l'office (4.95), la fête gagne par le
// nombre. Aucun cas en 2020-2050 : fête fictive (instantané de test).
import { describe, expect, it } from 'vitest';
import { computeTestDay, describeDayDecision, officeHeaders } from '../support/liturgical-day.ts';

const INPUT = {
  headers: [
    ...officeHeaders('Tempora/Pasc5-3', 'In Vigilia Ascensionis;;Feria;;4.95', undefined, ['horas']),
    ...officeHeaders('Tempora/Pasc5-3', 'In Vigilia Ascensionis;;Feria;;5', undefined, ['missa']),
    ...officeHeaders('Sancti/05-13', 'Festum fictum;;Duplex II classis;;5'),
  ],
  fixedEntries: [{ monthDay: '05-13', file: 'Sancti/05-13' }],
};
const OUTCOMES = { do: 'Tempora/Pasc5-3', feast: 'Sancti/05-13' };

describe('ascensionVigilMassRank', () => {
  it('messe, option do : la vigile gagne à égalité', () => {
    const day = computeTestDay('2026-05-13', INPUT, { domain: 'missa' });
    expect(day.day.precedence.winnerFile).toBe('Tempora/Pasc5-3');
    expect(day.day.occurrence.winner.ruleId).toBe('occurrence.ascension-vigil-mass-tie');
    expect(describeDayDecision(day, 'ascensionVigilMassRank')).toEqual([
      { option: 'do', outcomes: OUTCOMES, optionsDisagree: true },
    ]);
  });

  it('messe, réglage courant (feast) : la fête gagne', () => {
    const day = computeTestDay('2026-05-13', INPUT, { domain: 'missa', policy: 'current' });
    expect(day.day.precedence.winnerFile).toBe('Sancti/05-13');
  });

  it.each([4.9, 6])('messe, égalité à %s (hors de la IIe classe) : temporal, non consultée', (rank) => {
    const day = computeTestDay(
      '2026-05-13',
      {
        headers: [
          ...officeHeaders('Tempora/Pasc5-3', `In Vigilia Ascensionis;;Feria;;${rank}`),
          ...officeHeaders('Sancti/05-13', `Festum fictum;;Duplex;;${rank}`),
        ],
        fixedEntries: INPUT.fixedEntries,
      },
      { domain: 'missa' },
    );
    expect(day.day.precedence.winnerFile).toBe('Tempora/Pasc5-3');
    expect(day.day.occurrence.winner.ruleId).toBe('occurrence.temporal-not-outranked');
    expect(day.decisions).toEqual([]);
  });

  it('office : la fête gagne par le nombre, non consultée', () => {
    const day = computeTestDay('2026-05-13', INPUT);
    expect(day.day.precedence.winnerFile).toBe('Sancti/05-13');
    expect(day.decisions).toEqual([]);
  });
});
