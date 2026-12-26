// Contrastes promis par les couleurs : 4,5 pour ce qui se lit, 3 pour un contour utile (WCAG 2.2, critères 1.4.3 et 1.4.11).
import { describe, expect, test } from 'vitest';
import {
  DAY_INKS,
  SECTION_INKS,
  describeDayGround,
  describeSectionGround,
  type Ground,
  type SectionInk,
} from '../../src/theme/day-palette.ts';
import { COLORS, THEME_NAMES, type ThemeName } from '../../src/theme/tokens.ts';
import type { LiturgicalColor } from '@vigilia/liturgy-engine';

const readLuminance = (hex: string): number => {
  const [red, green, blue] = [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
};
const measureContrast = (a: string, b: string): number => {
  const [low, high] = [readLuminance(a), readLuminance(b)].sort((one, other) => one - other);
  return (high! + 0.05) / (low! + 0.05);
};
/** Paires trop pâles, avec leur mesure : la liste vide dit que tout se lit. */
const listTooPale = (pairs: Readonly<Record<string, readonly [string, string]>>, minimum: number) =>
  Object.entries(pairs)
    .map(([name, [ink, ground]]) => ({ name, contrast: measureContrast(ink, ground) }))
    .filter(({ contrast }) => contrast < minimum);

const listGrounds = (name: ThemeName): Readonly<Record<string, Ground>> => ({
  ...Object.fromEntries(
    (Object.keys(DAY_INKS) as LiturgicalColor[]).map((color) => [
      `jour ${color}`,
      describeDayGround(color, name, COLORS[name]),
    ]),
  ),
  ...Object.fromEntries(
    (Object.keys(SECTION_INKS) as SectionInk[]).map((section) => [
      `partie ${section}`,
      describeSectionGround(section, name, COLORS[name]),
    ]),
  ),
});

test('la mesure : noir sur blanc, 21 ; une couleur sur elle-même, 1', () => {
  expect(measureContrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
  expect(measureContrast('#a01c1c', '#a01c1c')).toBe(1);
});

describe.each(THEME_NAMES)('thème %s', (name) => {
  const colors = COLORS[name];
  const grounds = (['background', 'block', 'blockLit'] as const).map((key) => [key, colors[key]] as const);

  test('l’encre, l’encre secondaire et les rubriques se lisent sur chaque fond', () => {
    const pairs = Object.fromEntries(
      grounds.flatMap(([ground, value]) =>
        (['ink', 'inkSoft', 'rubric'] as const).map(
          (ink) => [`${ink} sur ${ground}`, [colors[ink], value]] as const,
        ),
      ),
    );
    expect(listTooPale(pairs, 4.5)).toEqual([]);
    // Sur un choix choisi, l'app n'écrit qu'à l'encre pleine : la secondaire y descendrait à 4,3.
    expect(listTooPale({ 'ink sur selected': [colors.ink, colors.selected] }, 4.5)).toEqual([]);
  });

  test('la barre du bas se lit, onglet au repos compris', () => {
    const pairs = { onRim: [colors.onRim, colors.rim], onRimSoft: [colors.onRimSoft, colors.rim] } as const;
    expect(listTooPale(pairs, 4.5)).toEqual([]);
  });

  test('un contour utile et le cadre du clavier se voient', () => {
    const pairs = Object.fromEntries(
      grounds.flatMap(([ground, value]) =>
        (['contour', 'focus'] as const).map(
          (line) => [`${line} sur ${ground}`, [colors[line], value]] as const,
        ),
      ),
    );
    expect(listTooPale(pairs, 3)).toEqual([]);
  });

  test('les mots posés sur un bandeau se lisent, à la couleur de chaque jour et de chaque partie', () => {
    const pairs = Object.fromEntries(
      Object.entries(listGrounds(name)).flatMap(([ground, { onGround, ground: value, pill }]) => [
        [`mots sur ${ground}`, [onGround, value]] as const,
        [`bouton sur ${ground}`, [pill.ink, pill.ground]] as const,
      ]),
    );
    expect(listTooPale(pairs, 4.5)).toEqual([]);
  });
});
