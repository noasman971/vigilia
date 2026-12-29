// Mesures du chapelet : le dessin, la gravure et le texte tiennent à l'écran, et la prière se voit sans défiler.
import { describe, expect, test } from 'vitest';
import { describeScreenShape } from '../../../src/layout/screen-shape.ts';
import { describeRosaryLayout, type RosaryPageContent } from '../../../src/screens/rosary/rosary-layout.ts';
import { measureRingWidth } from '../../../src/screens/rosary/rosary-ring.ts';

const PRAYER: RosaryPageContent = { hasText: true, hasPicture: true, hasMeditation: false };
const MEDITATION = { ...PRAYER, hasMeditation: true };

const PORTRAIT = [
  ...[320, 360, 390, 430].map((width) => ({ width, height: width * 2 })),
  { width: 320, height: 568 },
  { width: 768, height: 1024 },
];
const LANDSCAPE = [
  { width: 640, height: 320 },
  { width: 844, height: 390 },
  { width: 915, height: 412 },
];
/** Place entre l'en-tête et les boutons : environ 170 dp de moins que l'écran. */
const zoneOf = (height: number) => height - 170;

const layoutOf = (
  { width, height }: { readonly width: number; readonly height: number },
  content: RosaryPageContent = PRAYER,
  zoneHeight = zoneOf(height),
) => describeRosaryLayout(describeScreenShape({ width, height, fontScale: 1 }, 20), zoneHeight, content);

describe('le chapelet dessiné', () => {
  test('sur un téléphone courant, la taille de la maquette', () => {
    expect(layoutOf({ width: 390, height: 844 }).ringHeight).toBe(317);
  });

  test('le texte montré, il laisse à la prière près de la moitié de la place', () => {
    for (const size of PORTRAIT) {
      const zone = zoneOf(size.height);
      expect(layoutOf(size).ringHeight / zone).toBeLessThanOrEqual(0.52);
    }
  });

  test('le texte masqué, il grandit : le compte se lit de loin ; mais il tient dans la page', () => {
    for (const size of PORTRAIT) {
      const { ringHeight } = layoutOf(size, { ...PRAYER, hasText: false });
      expect(ringHeight).toBeGreaterThan(layoutOf(size).ringHeight);
      expect(ringHeight).toBeLessThanOrEqual(0.75 * zoneOf(size.height));
      expect(measureRingWidth(ringHeight)).toBeLessThan(size.width);
    }
  });

  test('couché, il prend la hauteur, et le texte se tient à côté', () => {
    for (const size of LANDSCAPE) {
      const zone = Math.max(190, zoneOf(size.height));
      const { isLandscape, ringHeight, columnWidth } = layoutOf(size, PRAYER, zone);
      expect(isLandscape).toBe(true);
      expect(ringHeight).toBeLessThan(zone);
      expect(measureRingWidth(ringHeight) + columnWidth).toBeLessThan(size.width);
      expect(columnWidth).toBeGreaterThan(size.width / 3);
    }
  });

  test('une fenêtre basse mais étroite, en écran partagé, garde les mots sous le dessin', () => {
    expect(layoutOf({ width: 360, height: 400 }).isLandscape).toBe(false);
  });

  test('plus grand sur une tablette', () => {
    const phone = layoutOf({ width: 390, height: 844 }).ringHeight;
    expect(layoutOf({ width: 768, height: 1024 }).ringHeight).toBeGreaterThan(1.3 * phone);
  });

  test('une zone minuscule, ou pas encore mesurée, le garde lisible', () => {
    for (const zone of [0, 1, 120]) {
      for (const size of [...PORTRAIT, ...LANDSCAPE]) {
        const layout = layoutOf(size, MEDITATION, zone);
        expect(layout.ringHeight).toBe(170);
        expect(Object.values(layout).every((value) => !Number.isNaN(value))).toBe(true);
        expect(layout.pictureRatio).toBeGreaterThan(0);
        expect(Number.isFinite(layout.pictureRatio)).toBe(true);
      }
    }
  });
});

test('la colonne du texte garde ses marges, et ne s’étale pas sur une tablette', () => {
  for (const size of [...PORTRAIT, ...LANDSCAPE, { width: 1280, height: 800 }]) {
    const { columnWidth, meditationWidth } = layoutOf(size, MEDITATION);
    for (const width of [columnWidth, meditationWidth]) {
      expect(width).toBeGreaterThan(200);
      expect(width).toBeLessThanOrEqual(Math.min(560, size.width - 40));
    }
  }
});

describe('la gravure d’un mystère', () => {
  test('seule, elle a la largeur de l’écran et la forme de la maquette', () => {
    const { pictureWidth, pictureRatio } = layoutOf({ width: 390, height: 844 });
    expect(pictureWidth).toBe(390);
    expect(pictureRatio).toBeCloseTo(390 / 360, 6);
  });

  test('au-dessus d’une méditation, elle est plus basse : les premières lignes se voient sans défiler', () => {
    for (const size of PORTRAIT) {
      const measureHeight = (content: RosaryPageContent) => {
        const { pictureWidth, pictureRatio } = layoutOf(size, content);
        expect(pictureWidth).toBeLessThanOrEqual(size.width);
        return pictureWidth / pictureRatio;
      };
      expect(measureHeight(MEDITATION)).toBeLessThan(measureHeight(PRAYER));
      expect(measureHeight(MEDITATION) / zoneOf(size.height)).toBeLessThanOrEqual(0.5);
    }
  });

  test('couchée, elle laisse la place de la méditation à côté d’elle ; sans gravure, le texte la prend', () => {
    for (const size of LANDSCAPE) {
      const { pictureWidth, meditationWidth } = layoutOf(size, MEDITATION);
      expect(pictureWidth + meditationWidth).toBeLessThan(size.width);
      const alone = layoutOf(size, { ...MEDITATION, hasPicture: false }).meditationWidth;
      expect(alone).toBeGreaterThan(meditationWidth);
    }
  });

  test('jamais une simple bande, même sur une tablette couchée', () => {
    for (const size of [...PORTRAIT, ...LANDSCAPE, { width: 1280, height: 600 }]) {
      for (const content of [PRAYER, MEDITATION]) {
        expect(layoutOf(size, content).pictureRatio).toBeLessThanOrEqual(1.75);
      }
    }
  });
});
