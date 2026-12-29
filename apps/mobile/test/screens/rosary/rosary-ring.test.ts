// Chapelet dessiné : cinquante-neuf grains à leur place, la croix, la médaille, et un seul allumé à chaque pas.
import { describe, expect, test } from 'vitest';
import { readPublicRosaries } from '../../../src/companion/public-rosaries.ts';
import { drawBeads } from '../../../src/screens/rosary/companion-ring.ts';
import { listLitBeads, readChain } from '../../../src/screens/rosary/companion-steps.ts';
import {
  measureRingWidth,
  RING_CIRCLE,
  RING_MEDAL,
  RING_VIEW,
  type RingBead,
} from '../../../src/screens/rosary/rosary-ring.ts';

const rosary = readPublicRosaries(null, 'simple').rosaries[0]!;
const { beads: KINDS, steps } = readChain({ rosary, series: 'joyful' });
const MEDAL = rosary.pendant + 1;
/** Contour d'un grain, dans la grille du dessin (`ring-view.tsx`). */
const STROKE = 1.3;
/** Bas du pendant : la croix commence là, son trait compris. */
const CROSS_TOP = 312 - 5 / 2;

const draw = (lit: readonly number[]) => drawBeads(KINDS, rosary.pendant, lit);
/** Grains dans l'ordre où ils se prient. */
const REST = [...draw([0]).beads].sort((one, other) => Number(one.key) - Number(other.key));
const measureGap = (one: RingBead, other: { readonly x: number; readonly y: number }) =>
  Math.hypot(one.x - other.x, one.y - other.y);

describe('le dessin', () => {
  test('cinq grains au pendant, puis cinquante-quatre sur le tour', () => {
    const isOnCircle = (bead: RingBead) =>
      Math.abs(measureGap(bead, RING_CIRCLE) - RING_CIRCLE.radius) < 0.01;
    expect(REST.map(isOnCircle)).toEqual(Array.from({ length: 59 }, (_, rank) => rank >= 5));
  });

  test('un gros grain pour chaque Pater, un petit pour chaque Ave', () => {
    const large = Math.max(...REST.map(({ radius }) => radius));
    const paters = REST.flatMap(({ key, radius }) => (radius === large ? [Number(key)] : []));
    expect(paters).toEqual([1, 5, 17, 28, 39, 50]);
    expect(new Set(REST.map(({ radius }) => radius)).size).toBe(2);
  });

  test('aucun grain n’en couvre un autre, ni la médaille, ni la croix ; tous tiennent dans la fenêtre', () => {
    // La place du même grain allumé, plus gros.
    const reach = 9.5 + STROKE / 2;
    for (const [rank, bead] of REST.entries()) {
      const { x, y, radius } = bead;
      for (const other of REST.slice(rank + 1)) {
        expect(measureGap(bead, other)).toBeGreaterThan(radius + other.radius);
      }
      expect(measureGap(bead, RING_MEDAL)).toBeGreaterThan(radius + RING_MEDAL.rx);
      expect(y + radius).toBeLessThan(CROSS_TOP);
      expect(x - reach).toBeGreaterThanOrEqual(RING_VIEW.x);
      expect(x + reach).toBeLessThanOrEqual(RING_VIEW.x + RING_VIEW.width);
      expect(y + reach).toBeLessThanOrEqual(RING_VIEW.height);
    }
  });

  test('on remonte le pendant, puis on fait le tour par la gauche, jusqu’à la médaille', () => {
    const pendant = REST.slice(0, 5).map(({ y }) => y);
    expect(pendant).toEqual([...pendant].sort((one, other) => other - one));
    const [first, last] = [REST[5]!, REST[58]!];
    expect(first.x).toBeLessThan(RING_CIRCLE.x);
    expect(first.x + last.x).toBeCloseTo(2 * RING_CIRCLE.x, 6);
  });

  test('garde sa forme à toute hauteur', () => {
    expect(measureRingWidth(362)).toBe(230);
    expect(measureRingWidth(181)).toBe(115);
  });
});

test('à chaque pas, un seul grain est allumé, plus gros, par-dessus ses voisins ; ceux d’avant sont dits', () => {
  for (const [rank, { bead }] of steps.entries()) {
    const { beads, cross, medal } = draw(listLitBeads(steps, rank));
    const states = [cross, medal, ...beads.map(({ state }) => state)];
    expect(states.filter((state) => state === 'now')).toHaveLength(1);
    if (bead === 0) expect(cross).toBe('now');
    else if (bead === MEDAL) expect(medal).toBe('now');
    else {
      expect(beads.at(-1)).toMatchObject({ key: String(bead), state: 'now' });
      expect(beads.at(-1)!.radius).toBeGreaterThan(REST.find(({ key }) => key === String(bead))!.radius);
    }
    if (bead > 0) expect(cross).toBe('said');
  }
});
