// Géométrie des lettrines et des signes en marge, en dp. Valeurs de référence : maquette C (corps 20,
// interligne 30, trois lignes : une capitale de 73 dp).
import { describe, expect, test } from 'vitest';
import {
  computeBaseline,
  computeDropCapGeometry,
  measureHangingSignTop,
  type DropCapMetrics,
} from '../../src/prayer-text/drop-cap-geometry.ts';
import { CAPITAL_BOXES, FONT_HEIGHTS } from '../../src/prayer-text/font-metrics.generated.ts';

const METRICS: DropCapMetrics = { size: 20, lineHeight: 30, width: 276, density: 2, scale: 'normal' };
/** Écart admis : les bases sont posées sur des pixels entiers. */
const ONE_PIXEL = 0.5;

const measure = (letter: string, lines: number, metrics = METRICS) => {
  const geometry = computeDropCapGeometry(letter, lines, metrics);
  if (geometry === null) throw new Error(`Pas de boîte pour ${letter}.`);
  const { capSize, capTop } = geometry;
  const base = capTop + FONT_HEIGHTS.title.ascent * capSize;
  return { ...geometry, base, top: base - FONT_HEIGHTS.title.capHeight * capSize };
};
/** Base de la ligne `line` (depuis 0) d'un texte à 20/30, densité 2. */
const baseOfLine = (line: number) => line * 30 + computeBaseline(40, 60, FONT_HEIGHTS.text) / 2;

describe('computeDropCapGeometry', () => {
  test('va du haut des capitales de la première ligne à la base de la dernière', () => {
    for (const letter of ['R', 'T', 'A', 'D', 'Æ', 'Á']) {
      for (const lines of [2, 3, 4, 5]) {
        const { base, top } = measure(letter, lines);
        expect(Math.abs(base - baseOfLine(lines - 1))).toBeLessThanOrEqual(ONE_PIXEL);
        expect(Math.abs(top - (baseOfLine(0) - 0.65 * 20))).toBeLessThanOrEqual(ONE_PIXEL);
      }
    }
    expect(measure('R', 3).capSize * FONT_HEIGHTS.title.capHeight).toBeCloseTo(73);
  });

  test('J et Q, qui descendent, tiennent entiers au-dessus de la ligne suivante', () => {
    for (const letter of ['J', 'Q']) {
      const { base, capSize, top } = measure(letter, 3);
      const bottom = base - ((CAPITAL_BOXES[letter]?.yMin ?? 0) / 1000) * capSize;
      expect(Math.abs(bottom - baseOfLine(2))).toBeLessThanOrEqual(2 * ONE_PIXEL);
      expect(Math.abs(top - (baseOfLine(0) - 0.65 * 20))).toBeLessThanOrEqual(2 * ONE_PIXEL);
    }
  });

  test('pose le jambage sur la marge et laisse le même blanc à chaque ligne', () => {
    const { capLeft, capSize, headLines } = measure('R', 3);
    const box = CAPITAL_BOXES.R;
    expect(capLeft + ((box?.xMin ?? 0) / 1000) * capSize).toBeCloseTo(0);
    expect(new Set(headLines.map(({ x }) => x)).size).toBe(1);
    for (const { x, width } of headLines) expect(x + width).toBeCloseTo(METRICS.width);
  });

  test('rentre la première ligne sous un A et sur un L', () => {
    const shiftOf = (letter: string, lines: number, scale: DropCapMetrics['scale'] = 'normal') => {
      const [first, second] = measure(letter, lines, { ...METRICS, scale }).headLines;
      return (second?.x ?? 0) - (first?.x ?? 0);
    };
    expect(shiftOf('A', 3)).toBeCloseTo(21);
    expect(shiftOf('Á', 2)).toBeCloseTo(12);
    expect(shiftOf('L', 3)).toBeCloseTo(15);
    expect(shiftOf('L', 2)).toBeCloseTo(8);
    expect(shiftOf('A', 2, 'large')).toBeCloseTo(6);
    expect(shiftOf('T', 3)).toBe(0);
  });

  test('refuse une lettre que la police des lettrines n’a pas mesurée', () => {
    expect(computeDropCapGeometry('a', 3, METRICS)).toBeNull();
  });
});

describe('measureHangingSignTop', () => {
  test('remonte un signe plus grand que le texte, descend un signe plus petit', () => {
    expect(measureHangingSignTop(1, METRICS)).toBe(0);
    expect(measureHangingSignTop(1.3, METRICS)).toBeLessThan(0);
    expect(measureHangingSignTop(0.8, METRICS)).toBeGreaterThan(0);
  });

  test('pose le signe sur la base du texte à toutes les densités', () => {
    for (const density of [2, 2.625, 3, 3.5]) {
      const size = Math.round(20 * density);
      const sign = Math.round(26 * density);
      const line = Math.round(30 * density);
      const metrics = { size: size / density, lineHeight: line / density, density };
      const top = Math.round(measureHangingSignTop(26 / 20, metrics) * density);
      const signBase = top + computeBaseline(sign, line, FONT_HEIGHTS.text);
      expect(Math.abs(signBase - computeBaseline(size, line, FONT_HEIGHTS.text))).toBeLessThanOrEqual(1);
    }
  });
});
