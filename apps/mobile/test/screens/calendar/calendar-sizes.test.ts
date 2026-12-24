/** Mesures du calendrier : ce qui doit tenir, du plus petit téléphone à la tablette, de 100 à 200 %. */
import { describe, expect, test } from 'vitest';
import { describeScreenShape, selectScreenMargins } from '../../../src/layout/screen-shape.ts';
import {
  computeCellSizes,
  computeMonthTitleSize,
  computeRowSizes,
  computeYearButtonWidth,
  YEAR_GAP,
} from '../../../src/screens/calendar/calendar-sizes.ts';
import { TARGET } from '../../../src/theme/tokens.ts';

const shapeOf = (width: number, fontScale: number) =>
  describeScreenShape({ width, height: 800, fontScale }, 20);
const SHAPES = [320, 360, 390, 430, 800].flatMap((width) =>
  [1, 1.3, 1.6, 2].map((fontScale) => shapeOf(width, fontScale)),
);

test('valeurs de la maquette sur un téléphone de 390 dp, à 100 %', () => {
  const shape = shapeOf(390, 1);
  expect(computeMonthTitleSize(shape)).toBe(42);
  expect(computeRowSizes(shape).numberSize).toBe(30);
  expect(computeRowSizes(shape).numberColumn).toBeCloseTo(42.3);
  expect(computeCellSizes(shape)).toEqual({ numberSize: 23, colorSize: 16 });
});

test('les titres cessent de grandir avant de sortir de l’écran', () => {
  expect(computeMonthTitleSize(shapeOf(360, 2))).toBeCloseTo(41.4);
  expect(computeMonthTitleSize(shapeOf(800, 2))).toBeCloseTo(89.6);
  expect(computeRowSizes(shapeOf(360, 2)).numberSize).toBe(45);
  expect(computeCellSizes(shapeOf(360, 1.4)).colorSize).toBe(18);
});

test('aucun texte d’une case sous 16 dp', () => {
  for (const shape of SHAPES) expect(computeCellSizes(shape).colorSize).toBeGreaterThanOrEqual(16);
});

describe('boutons des mois', () => {
  test('ils remplissent la place, sans déborder', () => {
    for (const shape of SHAPES) {
      const { rail } = selectScreenMargins(shape);
      const width = computeYearButtonWidth(shape, rail);
      const columns = Math.floor((shape.width - rail + YEAR_GAP) / (width + YEAR_GAP));
      const used = columns * width + (columns - 1) * YEAR_GAP;
      expect(used).toBeLessThanOrEqual(shape.width - rail);
      expect(shape.width - rail - used).toBeLessThan(columns);
      expect(width).toBeGreaterThan(TARGET.normal);
    }
  });

  test('deux colonnes sur un téléphone, une seule en très grand texte', () => {
    expect(computeYearButtonWidth(shapeOf(360, 1), 32)).toBe(162);
    expect(computeYearButtonWidth(shapeOf(360, 2), 20)).toBe(340);
  });
});
