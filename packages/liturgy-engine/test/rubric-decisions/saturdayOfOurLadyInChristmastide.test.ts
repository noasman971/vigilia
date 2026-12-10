// Point de décision saturdayOfOurLadyInChristmastide (confirmation ; CR n. 78) : samedis du 2 au
// 11 janvier, office de la Vierge (`Commune/C10b`). Un samedi plus tard en janvier : même office, sans
// la décision.
import { describe, expect, it } from 'vitest';
import { computeTestDay, describeDayDecision, officeHeaders } from '../support/liturgical-day.ts';

const INPUT = {
  headers: [
    ...officeHeaders('Tempora/Nat03', 'Die Tertia;;Feria;;1.2;;vide Sancti/01-01'),
    ...officeHeaders('Tempora/Epi1-6', 'Sabbato;;Feria;;1'),
    ...officeHeaders('Commune/C10b', 'Sanctæ Mariæ Sabbato;;Simplex;;1.3;;vide C10', undefined, ['horas']),
  ],
};

describe('saturdayOfOurLadyInChristmastide', () => {
  it('2026-01-03 : office de la Vierge, confirmation consultée', () => {
    const day = computeTestDay('2026-01-03', INPUT);
    expect(day.day.precedence.winnerFile).toBe('Commune/C10b');
    expect(day.day.occurrence.state.temporal.rank?.line).toBe(
      'Sanctæ Mariæ Sabbato;;Simplex;;1.3;;vide C10b',
    );
    expect(describeDayDecision(day, 'saturdayOfOurLadyInChristmastide')).toEqual([
      { option: 'do', outcomes: { do: 'office de la Vierge le samedi' }, optionsDisagree: false },
    ]);
  });

  it('2026-01-17 : office de la Vierge (C10b), décision non consultée', () => {
    const day = computeTestDay('2026-01-17', INPUT);
    expect(day.day.precedence.winnerFile).toBe('Commune/C10b');
    expect(describeDayDecision(day, 'saturdayOfOurLadyInChristmastide')).toEqual([]);
  });
});
