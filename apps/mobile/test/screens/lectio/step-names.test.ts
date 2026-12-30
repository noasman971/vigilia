import { describe, expect, it } from 'vitest';
import { layStepNames } from '../../../src/screens/lectio/step-names.ts';

const FOUR = ['Lire', 'Méditer', 'Prier', 'Contempler'];
const FIVE = [...FOUR, 'Agir'];

/** Place prise au corps donné, marges et flèche comprises : un nom a au moins la largeur d'une touche. */
function measure(names: readonly string[], { size, isBelowArrow }: ReturnType<typeof layStepNames>): number {
  const words = names.reduce((sum, name) => sum + Math.max(48, name.length * 0.62 * size), 0);
  return words + (names.length - 1) * 4 + 24 + (isBelowArrow ? 0 : 52);
}

describe('layStepNames', () => {
  it('garde le corps voulu quand les noms tiennent à côté de la flèche', () => {
    expect(layStepNames(FOUR, 390, 12)).toEqual({ size: 12, isBelowArrow: false });
    expect(layStepNames(FIVE, 390, 12)).toEqual({ size: 12, isBelowArrow: false });
  });

  it.each([320, 360, 390, 430])('à 200 %%, aucun nom ne se coupe sur %i points de large', (width) => {
    for (const names of [FOUR, FIVE]) {
      const layout = layStepNames(names, width, 24);
      expect(layout.size).toBeGreaterThanOrEqual(11);
      expect(measure(names, layout)).toBeLessThanOrEqual(width + 0.001);
    }
  });

  it('sur un écran très étroit, met la flèche au-dessus des cinq noms, même au corps courant', () => {
    const layout = layStepNames(FIVE, 320, 12);
    expect(layout.isBelowArrow).toBe(true);
    expect(measure(FIVE, layout)).toBeLessThanOrEqual(320 + 0.001);
  });
});
