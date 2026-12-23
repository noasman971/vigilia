import { describe, expect, it } from 'vitest';
import { describeScreenShape, selectScreenMargins } from '../../src/layout/screen-shape.ts';

const shapeOf = (width: number, height: number, fontScale = 1) =>
  describeScreenShape({ width, height, fontScale }, 20);

/** Téléphones couchés : courant, avec encoche, grand. */
const LYING_PHONES = [
  [800, 360],
  [844, 390],
  [915, 412],
] as const;
const TABLETS = [
  [1280, 800],
  [800, 1280],
  [960, 600],
] as const;

describe('la forme de l’écran', () => {
  it.each(LYING_PHONES)(
    'un téléphone couché de %d × %d est large et bas, pas une tablette',
    (width, height) => {
      expect(shapeOf(width, height)).toMatchObject({ isWide: true, isTablet: false, isShort: true });
    },
  );

  it.each(TABLETS)('une fenêtre de %d × %d est une tablette', (width, height) => {
    expect(shapeOf(width, height)).toMatchObject({ isWide: true, isTablet: true, isShort: false });
  });

  it('un téléphone droit n’est ni l’un ni l’autre', () => {
    expect(shapeOf(390, 844)).toMatchObject({ isWide: false, isTablet: false, isShort: false });
  });

  it('une petite tablette droite garde la mise en page d’un téléphone', () => {
    expect(shapeOf(600, 960)).toMatchObject({ isWide: false, isTablet: false });
  });
});

describe('les marges d’un écran', () => {
  it.each([...LYING_PHONES, ...TABLETS])('grandes à %d × %d, comme la maquette', (width, height) => {
    expect(selectScreenMargins(shapeOf(width, height))).toEqual({ rail: 88, threadX: 44, margin: 36 });
  });

  it('réduites quand la place manque', () => {
    expect(selectScreenMargins(shapeOf(390, 844))).toEqual({ rail: 32, threadX: 16, margin: 20 });
    expect(selectScreenMargins(shapeOf(320, 568, 2))).toEqual({ rail: 20, threadX: 9, margin: 12 });
  });
});
