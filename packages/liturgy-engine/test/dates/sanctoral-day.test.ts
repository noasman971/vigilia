// Clé du sanctoral (get_sday) : année bissextile, S. Matthias le 25 février.
import { describe, expect, test } from 'vitest';
import { LEAP_DAY_SANCTORAL_KEY, computeSanctoralKey, parseCivilDate } from '../../src/index.ts';

function keyOf(text: string): string {
  return computeSanctoralKey(parseCivilDate(text));
}

describe('computeSanctoralKey (get_sday, Date l. 252-271)', () => {
  test.each([2024, 2048])('année bissextile %i : 24 février doublé, S. Matthias (02-24) le 25', (year) => {
    const keys = [23, 24, 25, 26, 27, 28, 29].map((day) => keyOf(`${year}-02-${day}`));
    expect(keys).toEqual(['02-23', LEAP_DAY_SANCTORAL_KEY, '02-24', '02-25', '02-26', '02-27', '02-28']);
    expect(keyOf(`${year}-03-01`)).toBe('03-01');
    expect(keyOf(`${year}-01-31`)).toBe('01-31');
  });

  test('année commune : la clé est la date', () => {
    expect(['2026-02-23', '2026-02-24', '2026-02-28', '2026-03-01', '2026-12-31'].map(keyOf)).toEqual([
      '02-23',
      '02-24',
      '02-28',
      '03-01',
      '12-31',
    ]);
  });

  test('années séculaires : 1700, 1800, 1900 communes ; 2000 bissextile', () => {
    for (const year of [1700, 1800, 1900]) expect(keyOf(`${year}-02-24`)).toBe('02-24');
    expect(keyOf('2000-02-24')).toBe('02-29');
    expect(keyOf('2000-02-29')).toBe('02-28');
  });
});
