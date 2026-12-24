// Taille d'un titre : elle ne baisse que si un mot dépasse sa colonne.
import { describe, expect, test } from 'vitest';
import { measureTitleWord, resolveTitleSize } from '../../src/ui/title-size.ts';

const LONG = 'In Commemoratione S. Pauli Apostoli';
const phone = { width: 360, fontScale: 1 } as const;

describe('measureTitleWord', () => {
  // Largeurs relevées à part, dans les polices, par la relecture du 23 décembre 2026.
  test('mesure le plus long mot des titres dans les deux graisses', () => {
    expect(measureTitleWord('Commemoratione', 'day')).toBeCloseTo(7.14, 2);
    expect(measureTitleWord('Commemoratione', 'part')).toBeCloseTo(7.18, 2);
  });

  test('une lettre inconnue compte pour la plus large', () => {
    expect(measureTitleWord('Ω', 'day')).toBe(1);
  });
});

describe('resolveTitleSize', () => {
  const fit = { title: LONG, columnWidth: 288, density: 3 };

  test('garde la taille voulue si le mot tient, plafond de largeur compris', () => {
    expect(resolveTitleSize('part', phone, fit).fontSize).toBe(33);
    expect(
      resolveTitleSize('part', { width: 360, fontScale: 2 }, { ...fit, title: 'Dominica' }).fontSize,
    ).toBe(48.6);
    expect(resolveTitleSize('day', phone, { ...fit, title: '' }).fontSize).toBe(46);
  });

  test('sinon, le corps qu’Android arrondit au pixel du dessus tient encore', () => {
    for (const density of [1.5, 2, 2.625, 3, 3.5]) {
      const { fontSize, lineHeight, letterSpacing = 0 } = resolveTitleSize('day', phone, { ...fit, density });
      const drawn = Math.ceil(fontSize * density) / density;
      const width = drawn * measureTitleWord('Commemoratione', 'day') + 14 * letterSpacing;
      expect(fontSize).toBeLessThan(46);
      expect(width).toBeLessThanOrEqual(288 - 1 / density);
      // Deux pixels de corps au plus sont perdus : le titre reste aussi grand que possible.
      expect(width).toBeGreaterThan(288 - 17 / density);
      expect(lineHeight).toBeCloseTo(fontSize * 1.02, 5);
    }
  });

  test('ne donne pas d’interlettrage à un titre qui n’en a pas', () => {
    expect(resolveTitleSize('part', phone, fit)).not.toHaveProperty('letterSpacing');
  });
});
