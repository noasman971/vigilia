// Tableau n. 91 (étiquettes, lot P10) et rattachement supposé des candidats de DO.
import { describe, expect, it } from 'vitest';
import {
  classifySanctoralPrecedence,
  classifyTemporalPrecedence,
  getPrecedenceTableEntry,
  PRECEDENCE_TABLE,
} from '../../src/precedence/precedence-table.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';

describe('tableau n. 91', () => {
  it('28 numéros dans l’ordre ; en-têtes de classe I (1-13), II (14-21), III (22-26), n° 27 sans classe, IV (28)', () => {
    expect(PRECEDENCE_TABLE.map((entry) => entry.number)).toEqual(
      Array.from({ length: 28 }, (_, index) => index + 1),
    );
    const classOf = (number: number) => getPrecedenceTableEntry(number).classNumber;
    expect([1, 13, 14, 21, 22, 26, 27, 28].map(classOf)).toEqual([1, 1, 2, 2, 3, 3, null, 4]);
    expect(() => getPrecedenceTableEntry(29)).toThrow(RangeError);
  });

  it('temporal : dimanches, féries, Quatre-Temps, office du samedi', () => {
    const date = parseCivilDate('2026-12-18');
    expect(classifyTemporalPrecedence('Tempora/Adv1-0', 'Dominica I Adventus', date)).toBe(6);
    expect(classifyTemporalPrecedence('Tempora/Adv3-5', 'Feria VI', date)).toBe(18);
    expect(classifyTemporalPrecedence('Tempora/Adv1-2', 'Feria III', parseCivilDate('2026-12-01'))).toBe(25);
    expect(classifyTemporalPrecedence('Tempora/Pent06-0', 'Dominica VI', date)).toBe(15);
    expect(classifyTemporalPrecedence('Tempora/Quad2-3', 'Feria IV', date)).toBe(22);
    expect(classifyTemporalPrecedence('Tempora/Nat29', '', date)).toBe(17);
    expect(classifyTemporalPrecedence('Tempora/Nat03', '', date)).toBe(28);
    expect(classifyTemporalPrecedence('Commune/C10b', 'Sanctæ Mariæ Sabbato', date)).toBe(27);
  });

  it('sanctoral : fêtes nommées, classes, vigiles, mémoires seules', () => {
    const base = { title: 'Titulus', oldRank: 'Duplex', isLordsFeast: false };
    expect(classifySanctoralPrecedence({ ...base, file: 'Sancti/12-08', rank: 6.01 })).toBe(4);
    expect(classifySanctoralPrecedence({ ...base, file: 'Sancti/06-24', rank: 6.5 })).toBe(11);
    expect(classifySanctoralPrecedence({ ...base, file: 'Sancti/08-06', rank: 5, isLordsFeast: true })).toBe(
      14,
    );
    expect(classifySanctoralPrecedence({ ...base, file: 'Sancti/07-25', rank: 5 })).toBe(16);
    expect(classifySanctoralPrecedence({ ...base, file: 'Sancti/06-28', rank: 5, title: 'In Vigilia' })).toBe(
      21,
    );
    expect(classifySanctoralPrecedence({ ...base, file: 'Sancti/07-07', rank: 3 })).toBe(24);
    expect(classifySanctoralPrecedence({ ...base, file: 'Sancti/07-16sab', rank: 1.4 })).toBe(27);
    expect(
      classifySanctoralPrecedence({ ...base, file: 'Sancti/12-29r', rank: 2.9, oldRank: 'Comemoratio' }),
    ).toBe('commemoration');
  });
});
