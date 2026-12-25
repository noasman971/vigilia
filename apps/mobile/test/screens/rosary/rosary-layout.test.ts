// Place du chapelet : le texte ne touche pas les grains, et aucun mot de la barre n'est coupé.
import { describe, expect, test } from 'vitest';
import { describeScreenShape } from '../../../src/layout/screen-shape.ts';
import { computeLampStrength } from '../../../src/light/lamp-color.ts';
import { describeRosaryLayout } from '../../../src/screens/rosary/rosary-layout.ts';
import { describeRosaryRing } from '../../../src/screens/rosary/rosary-ring.ts';
import { THEME_NAMES } from '../../../src/theme/tokens.ts';
import { resolveTypeSize } from '../../../src/theme/typography.ts';

const WINDOWS = [
  ...[320, 360, 390, 430].map((width) => ({ width, height: width * 2 })),
  { width: 320, height: 480 },
  { width: 640, height: 320 },
  { width: 844, height: 390 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
];
const SHAPES = WINDOWS.flatMap((window) =>
  [1, 1.08, 1.15, 1.3, 1.5, 2].map((fontScale) => describeScreenShape({ ...window, fontScale }, 20)),
);
const layoutOf = (width: number, height: number, fontScale = 1) =>
  describeRosaryLayout(describeScreenShape({ width, height, fontScale }, 20));

test('le texte reste en dehors des grains et de l’anneau de la lampe, à toute taille', () => {
  for (const shape of SHAPES) {
    const { inset } = describeRosaryLayout(shape);
    const { beads, sizes } = describeRosaryRing({
      width: shape.width,
      height: 400,
      isTablet: shape.isTablet,
    });
    const left = Math.min(...beads.map(({ x }) => x));
    const top = Math.min(...beads.map(({ y }) => y));
    expect(inset.x).toBeGreaterThanOrEqual(left + sizes.lampRing);
    expect(inset.y).toBeGreaterThanOrEqual(top + sizes.lampRing);
  }
});

describe('disposition', () => {
  test('debout, le compte est sous la prière ; en grand texte il passe devant ; couché, sur la ligne du titre', () => {
    expect(layoutOf(390, 844).arrangement).toBe('portrait');
    expect(layoutOf(390, 844, 2).arrangement).toBe('largeText');
    expect(layoutOf(844, 390).arrangement).toBe('landscape');
    expect(layoutOf(844, 390, 2).arrangement).toBe('landscape');
  });

  test('couché, un *Ave* en trois lignes et « Touchez la page… » tiennent dans le cadre, au large', () => {
    // Pixel 9 couché : 411 dp de haut ; barre d'état 52, « Retour » 52, geste du bas 24. Dix points de marge, car
    // d'autres téléphones ont un peu moins de hauteur.
    const layout = layoutOf(869, 411);
    const field = 411 - 52 - 52 - 24 - layout.barHeight - 2 * layout.inset.y;
    const line = 20 * layout.sizeRatio * 1.5;
    const { lineHeight: titleLine } = resolveTypeSize('lead', 1, 869);
    const { lineHeight: hintLine } = resolveTypeSize('small', 1, 869);
    const content = titleLine + 3 * line + 2 * layout.prayerPadding + layout.hintGap + hintLine;
    expect(field - content).toBeGreaterThanOrEqual(10);
  });

  test('la prière grandit quand la place le permet', () => {
    const ratios = [layoutOf(844, 390), layoutOf(360, 640), layoutOf(390, 844), layoutOf(768, 1024)];
    expect(ratios.map(({ sizeRatio }) => sizeRatio)).toEqual([1, 1.05, 1.2, 1.45]);
  });

  test('texte masqué, le rang est plus grand, et tient dans l’écran', () => {
    for (const shape of SHAPES) {
      const { countSize, hiddenTextCountSize } = describeRosaryLayout(shape);
      expect(hiddenTextCountSize).toBeLessThan(shape.width / 2);
      if (shape.height >= 480) expect(hiddenTextCountSize).toBeGreaterThan(countSize);
    }
  });
});

describe('barre du bas', () => {
  test('une rangée tant que ses mots tiennent, deux au-delà ; toujours 48 dp au moins', () => {
    expect(layoutOf(390, 844)).toMatchObject({ hasTwoBarRows: false, hasArrow: true, barHeight: 72 });
    expect(layoutOf(320, 640)).toMatchObject({ hasTwoBarRows: false, hasArrow: false, barHeight: 60 });
    // Largeur mesurée : à 108 %, « Terminer » ne tient plus à côté des trois autres.
    expect(layoutOf(320, 640, 1.08).hasTwoBarRows).toBe(true);
    expect(layoutOf(390, 844, 2)).toMatchObject({ hasTwoBarRows: true, hasArrow: false });
    for (const shape of SHAPES) {
      expect(describeRosaryLayout(shape).barHeight).toBeGreaterThanOrEqual(48);
    }
  });

  test('sur deux rangées, « Précédent » et « Terminer » ont chacun leur moitié', () => {
    for (const shape of SHAPES) {
      const { hasTwoBarRows, barPadding } = describeRosaryLayout(shape);
      if (!hasTwoBarRows) continue;
      expect(3.94 * 18 * shape.fontScale + 2 * barPadding).toBeLessThanOrEqual(shape.width / 2);
    }
  });
});

test('la lampe reste allumée au bord du texte, dans chaque thème', () => {
  for (const shape of SHAPES) {
    const { inkDistance } = describeRosaryLayout(shape);
    for (const theme of THEME_NAMES) {
      const ink = { inkSoft: inkDistance, rubric: inkDistance };
      const setting = { theme, color: 'violet', base: 'background', radius: 104, ink } as const;
      expect(computeLampStrength(setting)).toBeGreaterThan(0);
    }
  }
});
