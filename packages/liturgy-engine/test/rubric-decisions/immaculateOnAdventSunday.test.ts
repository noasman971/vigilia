// Point de décision immaculateOnAdventSunday (confirmation ; CR n. 15) : 8 décembre un dimanche de
// l'Avent, l'Immaculée Conception gagne à égalité de nombres (6.01). Un autre jour : gagnante par le
// nombre, décision non consultée.
import { describe, expect, it } from 'vitest';
import { computeTestDay, describeDayDecision, officeHeaders } from '../support/liturgical-day.ts';

const INPUT = {
  headers: [
    ...officeHeaders('Tempora/Adv2-0', 'Dominica II Adventus;;Semiduplex;;6.01'),
    ...officeHeaders('Tempora/Adv2-2', 'Feria III;;Feria major;;2.1'),
    ...officeHeaders('Sancti/12-08', 'In Conceptione Immaculata;;Duplex I classis;;6.5;;ex C11'),
  ],
  fixedEntries: [{ monthDay: '12-08', file: 'Sancti/12-08' }],
};

describe('immaculateOnAdventSunday', () => {
  it('2024-12-08 : nombre ramené à 6.01, égalité, l’Immaculée gagne', () => {
    const day = computeTestDay('2024-12-08', INPUT);
    expect(day.day.occurrence.state.sanctoral.value).toBe(6.01);
    expect(day.day.occurrence.winner.ruleId).toBe('occurrence.immaculate-on-advent-sunday');
    expect(day.day.precedence.winnerFile).toBe('Sancti/12-08');
    expect(describeDayDecision(day, 'immaculateOnAdventSunday')).toEqual([
      { option: 'do', outcomes: { do: 'Sancti/12-08 (sanctoral)' }, optionsDisagree: false },
    ]);
  });

  it('2026-12-08, un mardi : gagnante par le nombre, non consultée', () => {
    const day = computeTestDay('2026-12-08', INPUT);
    expect(day.day.occurrence.winner.ruleId).toBe('occurrence.saint-above-temporal');
    expect(day.decisions).toEqual([]);
  });
});
