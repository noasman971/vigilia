// Point de décision holyFamilyJanuary13Sunday (confirmation ; CR n. 17b, 112a ; VAR n. 24) : 13 janvier
// un dimanche, la Sainte Famille gagne et la règle « No Sunday commemoratio » ôte la mémoire du Baptême.
// Un autre dimanche de la Sainte Famille, rien à ôter : règle notée, décision non consultée.
import { describe, expect, it } from 'vitest';
import { computeTestDay, describeDayDecision, officeHeaders } from '../support/liturgical-day.ts';

const INPUT = {
  headers: [
    ...officeHeaders(
      'Tempora/Epi1-0',
      'Sanctæ Familiæ;;Duplex II classis;;5',
      'No Sunday Commemoratio\nFestum Domini',
    ),
    ...officeHeaders('Sancti/01-13', 'Commemoratio Baptismatis;;Duplex II. classis;;5;;ex Sancti/01-06'),
    ...officeHeaders('Sancti/01-11', 'Die Undecima;;Feria;;1.2;;vide Sancti/01-06'),
  ],
  fixedEntries: [
    { monthDay: '01-11', file: 'Sancti/01-11' },
    { monthDay: '01-13', file: 'Sancti/01-13' },
  ],
};

describe('holyFamilyJanuary13Sunday', () => {
  it('2030-01-13 : Sainte Famille, mémoires ôtées, confirmation consultée', () => {
    const day = computeTestDay('2030-01-13', INPUT);
    expect(day.day.precedence).toMatchObject({
      winnerFile: 'Tempora/Epi1-0',
      commemorationsRemovedBy: 'precedence.no-sunday-commemoratio',
    });
    expect(day.day.occurrence.losing.file).toBe('Sancti/01-13');
    expect(describeDayDecision(day, 'holyFamilyJanuary13Sunday')).toEqual([
      { option: 'do', outcomes: { do: 'Tempora/Epi1-0 sans mémoire' }, optionsDisagree: false },
    ]);
  });

  it('2026-01-11 : la férie est ôtée par c5, rien à ôter ensuite', () => {
    const day = computeTestDay('2026-01-11', INPUT);
    expect(day.day.precedence.commemorationsRemovedBy).toBe('precedence.no-sunday-commemoratio');
    expect(describeDayDecision(day, 'holyFamilyJanuary13Sunday')).toEqual([]);
  });
});
