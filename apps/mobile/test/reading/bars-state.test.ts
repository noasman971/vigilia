import { describe, expect, it } from 'vitest';
import { nextBarsState, restartBars, type BarsState } from '../../src/reading/bars-state.ts';

/** Défile par ces hauteurs ; rend « cachées ? » après chacune. */
function scrollThrough(start: BarsState, heights: readonly number[]): boolean[] {
  let state = start;
  return heights.map((y) => (state = nextBarsState(state, y, false, false)).hidden);
}

describe('les barres', () => {
  it("s'effacent après 24 dp vers le bas, jamais dans les 90 premiers", () => {
    expect(scrollThrough(restartBars(false), [0, 50, 90, 91])).toEqual([false, false, false, true]);
    expect(scrollThrough(restartBars(false), [500, 523, 524])).toEqual([false, false, true]);
  });

  it('comptent depuis le point le plus haut, quelle que soit la vitesse', () => {
    expect(scrollThrough(restartBars(false), [500, 510, 495, 518, 519])).toEqual([
      false,
      false,
      false,
      false,
      true,
    ]);
  });

  it('reviennent après 36 dp vers le haut, ou tout en haut', () => {
    expect(scrollThrough(restartBars(true), [500, 465, 464])).toEqual([true, true, false]);
    expect(scrollThrough({ hidden: true, anchor: 60 }, [41, 39])).toEqual([true, false]);
  });

  it("ne se cachent jamais si elles sont retenues, et l'ancre suit", () => {
    expect(nextBarsState({ hidden: true, anchor: 500 }, 520, false, true)).toEqual({
      hidden: false,
      anchor: 520,
    });
  });

  it('ne bougent pas pendant un saut', () => {
    expect(nextBarsState({ hidden: false, anchor: 100 }, 9000, true, false)).toEqual({
      hidden: false,
      anchor: 9000,
    });
    expect(nextBarsState({ hidden: true, anchor: 9000 }, 100, true, false).hidden).toBe(true);
  });

  it("repartent du prochain défilement après une touche, où que l'on soit", () => {
    expect(scrollThrough(restartBars(false), [9000, 9023, 9024])).toEqual([false, false, true]);
    expect(scrollThrough(restartBars(true), [9000, 8965, 8964])).toEqual([true, true, false]);
  });
});
