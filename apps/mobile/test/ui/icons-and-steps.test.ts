import { describe, expect, it } from 'vitest';
import { PRAYER_SIZES } from '../../src/preferences/settings.ts';
import { ICON_GRID, ICON_SHAPES, ICON_STROKE, type IconShape } from '../../src/ui/icon-shapes.ts';
import { stepChoice } from '../../src/ui/step-choice.ts';

describe('icônes', () => {
  const shapes: readonly (readonly [string, readonly IconShape[]])[] = Object.entries(ICON_SHAPES);

  it('commencent chaque tracé par un point de la grille', () => {
    for (const [name, icon] of shapes) {
      for (const shape of icon) {
        if (!('d' in shape)) continue;
        const start = /^M(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/.exec(shape.d);
        expect(start, name).not.toBeNull();
        expect(Math.max(Number(start?.[1]), Number(start?.[2])), name).toBeLessThanOrEqual(ICON_GRID);
      }
    }
  });

  it('gardent chaque cercle, trait compris, dans la grille', () => {
    for (const [name, icon] of shapes) {
      for (const shape of icon) {
        if (!('center' in shape)) continue;
        const reach = shape.radius + (shape.strokeWidth ?? ICON_STROKE) / 2;
        expect(Math.min(...shape.center) - reach, name).toBeGreaterThanOrEqual(0);
        expect(Math.max(...shape.center) + reach, name).toBeLessThanOrEqual(ICON_GRID);
      }
    }
  });
});

describe('stepChoice', () => {
  it('passe à la taille voisine', () => {
    expect(stepChoice(PRAYER_SIZES, 20, 1)).toBe(22);
    expect(stepChoice(PRAYER_SIZES, 20, -1)).toBe(18);
  });

  it("s'arrête aux deux bouts", () => {
    expect(stepChoice(PRAYER_SIZES, 16, -1)).toBeNull();
    expect(stepChoice(PRAYER_SIZES, 40, 1)).toBeNull();
  });

  it('ne devine rien pour une valeur hors de la liste', () => {
    expect(stepChoice<number>(PRAYER_SIZES, 21, 1)).toBeNull();
  });
});
