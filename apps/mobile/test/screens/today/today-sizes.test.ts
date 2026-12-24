import { describe, expect, test } from 'vitest';
import { describeScreenShape } from '../../../src/layout/screen-shape.ts';
import {
  measureSearchDistance,
  resolveActionHeights,
  resolveDateGap,
  resolveFeastColumn,
  resolveFeastTitle,
  resolveMassButtonHeight,
  resolveOrdinaryColumn,
  resolveOrdinaryTitle,
} from '../../../src/screens/today/today-sizes.ts';

const shapeOf = (width: number, height: number, fontScale = 1) =>
  describeScreenShape({ width, height, fontScale }, 20);

/** Titre sans long mot : la taille voulue tient partout. */
const SHORT = { title: 'Dominica in Albis', density: 3 };

describe('jour ordinaire', () => {
  test('téléphone de la maquette : la taille de l’interface, la messe à 21 % de la hauteur', () => {
    const phone = shapeOf(390, 844);
    expect(resolveOrdinaryTitle(phone, SHORT)).toMatchObject({ fontSize: 46, letterSpacing: -0.012 * 46 });
    expect(resolveActionHeights(phone).mass).toBeCloseTo(177.2, 1);
    expect(resolveActionHeights(phone).other).toBe(92);
    expect(resolveDateGap(phone)).toBeCloseTo(42.2, 1);
  });

  test('un mot plus large que la colonne fait baisser le titre, et lui seul', () => {
    const phone = shapeOf(360, 800);
    const title = 'In Commemoratione S. Pauli Apostoli';
    const { fontSize, lineHeight, letterSpacing } = resolveOrdinaryTitle(phone, { title, density: 3 });
    expect(resolveOrdinaryColumn(phone)).toBe(288);
    expect(resolveOrdinaryTitle(phone, SHORT).fontSize).toBe(46);
    expect(fontSize).toBeGreaterThan(40);
    expect(fontSize).toBeLessThan(42);
    expect(lineHeight).toBeCloseTo(fontSize * 1.02, 5);
    expect(letterSpacing).toBeCloseTo(-0.012 * 46, 5);
  });

  test('petit téléphone : titre et blocs plus petits', () => {
    const small = shapeOf(360, 640);
    expect(resolveOrdinaryTitle(small, SHORT).fontSize).toBe(38);
    expect(resolveActionHeights(small)).toEqual({ mass: 104, other: 76 });
    expect(resolveDateGap(small)).toBe(0);
  });

  test('texte à 200 % : le titre s’arrête à une part de la largeur', () => {
    const large = shapeOf(360, 640, 2);
    expect(resolveOrdinaryTitle(large, SHORT).fontSize).toBeCloseTo(50.4, 5);
    expect(resolveActionHeights(large)).toEqual({ mass: 76, other: 76 });
    expect(resolveDateGap(large)).toBe(16);
  });

  test('tablette', () => {
    const tablet = shapeOf(800, 1280);
    expect(resolveOrdinaryTitle(tablet, SHORT).fontSize).toBe(82);
    expect(resolveActionHeights(tablet)).toEqual({ mass: 176, other: 176 });
  });
});

describe('page de titre', () => {
  test('titre et colonne', () => {
    expect(resolveFeastTitle(shapeOf(390, 844), SHORT).fontSize).toBe(36);
    expect(resolveFeastTitle(shapeOf(360, 640), SHORT).fontSize).toBe(30);
    expect(resolveFeastTitle(shapeOf(360, 640, 2), SHORT).fontSize).toBeCloseTo(39.6, 5);
    expect(resolveFeastColumn(shapeOf(390, 844))).toBe(334);
    expect(resolveFeastColumn(shapeOf(360, 640))).toBe(312);
    expect(resolveFeastColumn(shapeOf(800, 1280))).toBe(608);
    expect(resolveFeastColumn(shapeOf(1280, 800))).toBe(640);
  });

  test('le bouton garde une grande cible', () => {
    expect(resolveMassButtonHeight(shapeOf(390, 844))).toBe(60);
    expect(resolveMassButtonHeight(shapeOf(360, 640))).toBe(56);
  });
});

describe('distance de « Rechercher » à la lampe d’une fête', () => {
  test('assez loin sur un téléphone courant, plus près sur un petit', () => {
    expect(measureSearchDistance(shapeOf(360, 800))).toBeGreaterThan(80);
    expect(measureSearchDistance(shapeOf(320, 640))).toBeCloseTo(62.8, 0);
    expect(measureSearchDistance(shapeOf(360, 800, 1.21))).toBeCloseTo(67.6, 0);
  });

  test('texte serré : la lampe passe dans l’autre coin', () => {
    const narrow = shapeOf(320, 640, 2);
    expect(narrow.isNarrow).toBe(true);
    expect(measureSearchDistance(narrow)).toBeGreaterThan(80);
  });
});
