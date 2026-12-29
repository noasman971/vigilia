// Numéros des psaumes : la table entière, écrite à la main d'après la concordance connue de la Vulgate et de l'hébreu.
import { describe, expect, test } from 'vitest';
import { convertPsalmNumber } from '../../src/library/psalm-numbers.ts';

/** « Vulgate → hébreu » : suites de psaumes à l'écart constant, puis les psaumes coupés ou réunis. */
const TO_HEBREW: readonly (readonly [first: number, last: number, hebrew: number])[] = [
  [1, 9, 1],
  [10, 112, 11],
  [113, 113, 114],
  [114, 114, 116],
  [115, 115, 116],
  [116, 145, 117],
  [146, 146, 147],
  [147, 147, 147],
  [148, 150, 148],
];

/** « Hébreu → Vulgate » : le début de la même table, lue dans l'autre sens. */
const TO_VULGATE: readonly (readonly [first: number, last: number, vulgate: number])[] = [
  [1, 9, 1],
  [10, 10, 9],
  [11, 113, 10],
  [114, 114, 113],
  [115, 115, 113],
  [116, 116, 114],
  [117, 146, 116],
  [147, 147, 146],
  [148, 150, 148],
];

const spread = (table: readonly (readonly [number, number, number])[]) =>
  new Map(
    table.flatMap(([first, last, other]) =>
      Array.from({ length: last - first + 1 }, (_, index) => [first + index, other + index] as const),
    ),
  );

const PSALMS = Array.from({ length: 150 }, (_, index) => index + 1);

describe('cent cinquante psaumes', () => {
  test.each([
    ['de la Vulgate à l’hébreu', TO_HEBREW, 'vulgate', 'hebrew'],
    ['de l’hébreu à la Vulgate', TO_VULGATE, 'hebrew', 'vulgate'],
  ] as const)('%s', (_label, table, from, to) => {
    const expected = spread(table);
    expect([...expected.keys()]).toEqual(PSALMS);
    for (const psalm of PSALMS)
      expect(convertPsalmNumber(psalm, from, to), String(psalm)).toBe(expected.get(psalm));
  });

  test('dans la même numérotation, rien ne change', () => {
    for (const psalm of PSALMS) {
      expect(convertPsalmNumber(psalm, 'vulgate', 'vulgate')).toBe(psalm);
      expect(convertPsalmNumber(psalm, 'hebrew', 'hebrew')).toBe(psalm);
    }
  });

  test('l’aller-retour rend le même psaume, sauf la seconde moitié d’un psaume coupé', () => {
    const goAndReturn = (psalm: number, from: 'vulgate' | 'hebrew', to: 'vulgate' | 'hebrew') =>
      convertPsalmNumber(convertPsalmNumber(psalm, from, to), to, from);
    expect(PSALMS.filter((psalm) => goAndReturn(psalm, 'vulgate', 'hebrew') !== psalm)).toEqual([115, 147]);
    expect(PSALMS.filter((psalm) => goAndReturn(psalm, 'hebrew', 'vulgate') !== psalm)).toEqual([10, 115]);
  });

  test('ceux que tous connaissent', () => {
    // Miserere, De profundis, Dominus regit me, Beati immaculati.
    expect([50, 129, 22, 118].map((psalm) => convertPsalmNumber(psalm, 'vulgate', 'hebrew'))).toEqual([
      51, 130, 23, 119,
    ]);
  });
});
