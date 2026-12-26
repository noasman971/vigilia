// Chapelet dessiné : cinquante-neuf grains à leur place, la croix, la médaille, et un seul allumé à chaque pas.
import { describe, expect, test } from 'vitest';
import type { RosaryFormId } from '../../../src/devotions/rosary-forms.ts';
import { CROSS_BEAD, MEDAL_BEAD, ROSARY_STEPS } from '../../../src/devotions/rosary-steps.ts';
import {
  describeRing,
  RING_CIRCLE,
  RING_MEDAL,
  RING_VIEW,
  type RingBead,
} from '../../../src/screens/rosary/rosary-ring.ts';

/** Contour d'un grain, dans la grille du dessin (`ring-view.tsx`). */
const STROKE = 1.3;
/** Bas du pendant : la croix commence là (`RING_CROSS`), son trait compris. */
const CROSS_TOP = 312 - 5 / 2;

/** Grains dans l'ordre où ils se prient. */
const listInOrder = (lit: number): readonly RingBead[] =>
  [...describeRing(lit).beads].sort((one, other) => Number(one.key) - Number(other.key));
const REST = listInOrder(CROSS_BEAD);
const measureGap = (one: RingBead, other: { readonly x: number; readonly y: number }) =>
  Math.hypot(one.x - other.x, one.y - other.y);
const isOnCircle = (bead: RingBead) => Math.abs(measureGap(bead, RING_CIRCLE) - RING_CIRCLE.radius) < 0.01;

describe('le dessin', () => {
  test('cinq grains au pendant, puis cinquante-quatre sur le tour', () => {
    expect(REST.map(isOnCircle)).toEqual(Array.from({ length: 59 }, (_, rank) => rank >= 5));
  });

  test('un gros grain pour chaque Pater, un petit pour chaque Ave', () => {
    const large = Math.max(...REST.map(({ radius }) => radius));
    // Au pendant le premier et le dernier, puis un après dix petits grains.
    expect(REST.flatMap(({ key, radius }) => (radius === large ? [Number(key)] : []))).toEqual([
      ...[1, 5, 16, 27, 38, 49],
    ]);
    expect(new Set(REST.map(({ radius }) => radius)).size).toBe(2);
  });

  test('aucun grain n’en couvre un autre, ni la médaille, ni la croix ; tous tiennent dans la fenêtre', () => {
    for (const [rank, bead] of REST.entries()) {
      const { y, radius } = bead;
      for (const other of REST.slice(rank + 1)) {
        expect(measureGap(bead, other)).toBeGreaterThan(radius + other.radius);
      }
      expect(measureGap(bead, RING_MEDAL)).toBeGreaterThan(radius + RING_MEDAL.rx);
      expect(y + radius).toBeLessThan(CROSS_TOP);
    }
    for (const { x, y } of REST) {
      // La place du même grain allumé, plus gros.
      const reach = 9.5 + STROKE / 2;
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
    // La troisième dizaine passe en haut.
    expect(REST[5 + 11 * 2 + 4]!.y).toBeLessThan(RING_CIRCLE.y - 0.95 * RING_CIRCLE.radius);
  });
});

describe('le grain allumé', () => {
  /** Rang de tout ce qui est dans un état, croix (0) et médaille comprises. */
  const listRanks = (lit: number, wanted: string) => {
    const { beads, cross, medal } = describeRing(lit);
    return [
      ...(cross === wanted ? [CROSS_BEAD] : []),
      ...beads.flatMap(({ key, state }) => (state === wanted ? [Number(key)] : [])),
      ...(medal === wanted ? [MEDAL_BEAD] : []),
    ].sort((one, other) => one - other);
  };

  test.each(Object.keys(ROSARY_STEPS) as RosaryFormId[])(
    '%s : à chaque prière, un seul est allumé ; ceux d’avant sont dits, les autres attendent',
    (form) => {
      for (const step of ROSARY_STEPS[form]) {
        if (step.kind !== 'prayer') continue;
        const ranks = Array.from({ length: MEDAL_BEAD + 1 }, (_, rank) => rank);
        expect(listRanks(step.bead, 'now')).toEqual([step.bead]);
        expect(listRanks(step.bead, 'said')).toEqual(ranks.slice(0, step.bead));
        expect(listRanks(step.bead, 'next')).toEqual(ranks.slice(step.bead + 1));
      }
    },
  );

  test('il est plus gros qu’au repos, et se dessine par-dessus ses voisins', () => {
    for (const bead of REST) {
      const drawn = describeRing(Number(bead.key)).beads;
      expect(drawn.at(-1)).toMatchObject({ key: bead.key, state: 'now', x: bead.x, y: bead.y });
      expect(drawn.at(-1)!.radius).toBeGreaterThan(bead.radius);
    }
  });
});
