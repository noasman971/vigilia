// Corps, interligne et lettrines selon l'écran et les réglages (maquette C).
import { describe, expect, test } from 'vitest';
import { describeScreenShape } from '../../src/layout/screen-shape.ts';
import {
  computePrayerMetrics,
  resolvePrayerSize,
  selectCapLines,
  toStyleSize,
} from '../../src/prayer-text/prayer-size.ts';

type Case = {
  width?: number;
  height?: number;
  fontScale?: number;
  prayerSize?: 20 | 25 | 40;
  density?: number;
};

const measure = ({ width = 412, height = 915, fontScale = 1, prayerSize = 20, density = 2.625 }: Case = {}) =>
  computePrayerMetrics({
    shape: describeScreenShape({ width, height, fontScale }, prayerSize),
    settings: { prayerSize, leading: 'normal' },
    columnWidth: width - 84,
    marginIn: 60,
    density,
    roundsSizesUp: true,
  });

describe('computePrayerMetrics', () => {
  test('pose le corps, l’interligne et la largeur sur des pixels entiers', () => {
    for (const density of [2, 2.625, 3, 3.5]) {
      const metrics = measure({ density });
      for (const value of [metrics.size, metrics.lineHeight, metrics.width]) {
        expect(Math.abs(value * density - Math.round(value * density))).toBeLessThan(1e-6);
      }
      // L'arrondi d'Android au pixel supérieur rend bien le corps compté.
      const styled = toStyleSize(metrics.size, metrics);
      expect(Math.ceil(styled * density)).toBe(Math.round(metrics.size * density));
    }
  });

  test('plafonne le corps à 12 % de la largeur et l’agrandit sur une page large', () => {
    const shapeOf = (width: number, height: number, fontScale: number) =>
      describeScreenShape({ width, height, fontScale }, 40);
    expect(resolvePrayerSize(shapeOf(360, 800, 2), 40)).toBeCloseTo(43.2);
    expect(resolvePrayerSize(shapeOf(800, 1280, 1), 20)).toBeCloseTo(23);
    // Téléphone couché : large, mais bas.
    expect(resolvePrayerSize(shapeOf(915, 412, 1), 20)).toBe(20);
  });

  test('choisit la hauteur des lettrines', () => {
    const lines = (metrics: ReturnType<typeof measure>) =>
      (['canon', 3, 2] as const).map((cap) => selectCapLines(cap, metrics));
    expect(lines(measure())).toEqual([4, 3, 2]);
    expect(lines(measure({ width: 360 }))).toEqual([3, 3, 2]);
    expect(lines(measure({ width: 800, height: 1280 }))).toEqual([5, 3, 2]);
    expect(lines(measure({ prayerSize: 25 }))).toEqual([3, 2, 2]);
  });

  test('ne pend les signes dans la marge que si elle est assez large', () => {
    expect(measure()).toMatchObject({ hasMarginSigns: true, signGap: 8, scale: 'normal' });
    expect(measure({ width: 360 }).signGap).toBe(6);
    expect(measure({ prayerSize: 25 })).toMatchObject({ hasMarginSigns: false, scale: 'large' });
    expect(measure({ prayerSize: 40, width: 800, height: 1280 }).hasMarginSigns).toBe(true);
  });

  test('un facteur agrandit le corps et l’interligne, sans passer le plafond de largeur', () => {
    const input = {
      shape: describeScreenShape({ width: 360, height: 800, fontScale: 1 }, 20),
      settings: { prayerSize: 20, leading: 'normal' },
      ...{ columnWidth: 276, marginIn: 60, density: 1, roundsSizesUp: false },
    } as const;
    const usual = computePrayerMetrics(input);
    expect(computePrayerMetrics({ ...input, sizeRatio: 1 })).toEqual(usual);
    const larger = computePrayerMetrics({ ...input, sizeRatio: 1.5 });
    expect(larger).toEqual({ ...usual, size: 30, lineHeight: 45 });
    // 12 % de 360 dp : 43,2.
    expect(computePrayerMetrics({ ...input, sizeRatio: 3 }).size).toBe(43);
  });
});
