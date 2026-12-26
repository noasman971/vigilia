// Taille d'un titre : elle ne baisse que si un mot dépasse sa colonne.
import { describe, expect, test } from 'vitest';
import { measureTitleWord, resolvePageTitle, resolveTitleSize } from '../../src/ui/title-size.ts';

const LONG = 'In Commemoratione S. Pauli Apostoli';
const phone = { width: 360, fontScale: 1 } as const;
/** Le même téléphone, texte agrandi à 200 %. */
const enlarged = { width: 360, fontScale: 2 } as const;

describe('measureTitleWord', () => {
  // Relevé à part, avec le moteur de texte de Windows, dans le fichier de la police (26 décembre 2026).
  test('mesure le plus long mot des titres, crénage compris', () => {
    for (const type of ['part', 'mass', 'day'] as const) {
      expect(measureTitleWord('Commemoratione', type)).toBeCloseTo(8.865, 3);
    }
  });

  test('une lettre inconnue compte pour la plus large', () => {
    expect(measureTitleWord('Ω', 'day')).toBe(1);
  });
});

describe('resolveTitleSize', () => {
  const fit = { title: LONG, columnWidth: 320, density: 3 };

  test('garde la taille voulue si le mot tient, plafond de largeur compris', () => {
    expect(resolveTitleSize('part', phone, fit).fontSize).toBe(22);
    expect(resolveTitleSize('day', phone, fit).fontSize).toBe(29);
    expect(resolveTitleSize('part', enlarged, { ...fit, title: 'Dominica' }).fontSize).toBe(36);
    expect(resolveTitleSize('day', phone, { ...fit, title: '' }).fontSize).toBe(29);
  });

  test('sinon, le corps qu’Android arrondit au pixel du dessus tient encore', () => {
    for (const density of [1.5, 2, 2.625, 3, 3.5]) {
      const {
        fontSize,
        lineHeight,
        letterSpacing = 0,
      } = resolveTitleSize('day', enlarged, {
        ...fit,
        density,
      });
      const drawn = Math.ceil(fontSize * density) / density;
      const width = drawn * measureTitleWord('Commemoratione', 'day') + 14 * letterSpacing;
      expect(fontSize).toBeLessThan(360 * 0.115);
      expect(width).toBeLessThanOrEqual(320 - 1 / density);
      // Deux pixels de corps au plus sont perdus : le titre reste aussi grand que possible.
      expect(width).toBeGreaterThan(320 - 19 / density);
      expect(lineHeight).toBeCloseTo(fontSize * 1.18, 5);
    }
  });

  test('ne donne pas d’interlettrage à un titre qui n’en a pas', () => {
    expect(resolveTitleSize('part', phone, fit)).not.toHaveProperty('letterSpacing');
    expect(resolveTitleSize('day', phone, fit).letterSpacing).toBeCloseTo(-0.012 * 29, 5);
  });
});

test('le titre d’une heure grandit sur une tablette, et garde ses mots entiers en grand texte', () => {
  const fit = { title: 'Ad Completorium', columnWidth: 280, density: 3 };
  expect(resolvePageTitle({ ...phone, isTablet: false }, fit).fontSize).toBe(25);
  expect(resolvePageTitle({ width: 800, fontScale: 1, isTablet: true }, fit).fontSize).toBe(34);
  const { fontSize } = resolvePageTitle({ ...enlarged, isTablet: false }, fit);
  expect(fontSize * measureTitleWord('Completorium', 'part')).toBeLessThanOrEqual(280);
});
