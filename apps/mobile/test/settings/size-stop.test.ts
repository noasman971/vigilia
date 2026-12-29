import { expect, test } from 'vitest';
import { findStop } from '../../src/screens/settings/size-stop.ts';

test('le curseur prend le cran le plus proche du doigt', () => {
  expect([0, 12, 13, 99, 100].map((x) => findStop(x, 100, 5))).toEqual([0, 0, 1, 4, 4]);
});

test('hors de la course, le bout le plus proche ; avant toute mesure, le premier cran', () => {
  expect(findStop(-40, 100, 9)).toBe(0);
  expect(findStop(400, 100, 9)).toBe(8);
  expect(findStop(50, 0, 9)).toBe(0);
});
