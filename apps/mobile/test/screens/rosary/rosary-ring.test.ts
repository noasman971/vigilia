// Tour du chapelet : cinquante-cinq grains sur le fil, sans chevauchement, et la lampe sur le bon.
import { describe, expect, test } from 'vitest';
import { DECADES_ONLY, listRosarySteps } from '../../../src/devotions/rosary-steps.ts';
import {
  describeRingAt,
  describeRosaryRing,
  type RingBead,
  type RingFrame,
  type RingPoint,
  type RosaryRing,
} from '../../../src/screens/rosary/rosary-ring.ts';

/** Largeurs de l'ADR 0012, lot D3 ; hauteurs : page d'un téléphone et d'une tablette, barres ôtées. */
const FRAMES: readonly RingFrame[] = [
  { width: 320, height: 400, isTablet: false },
  { width: 360, height: 560, isTablet: false },
  { width: 390, height: 660, isTablet: false },
  { width: 700, height: 960, isTablet: true },
  // Très basses : grand texte sur un petit téléphone, téléphone couché.
  { width: 320, height: 250, isTablet: false },
  { width: 640, height: 190, isTablet: false },
];
/** Contour d'un grain (maquette C). */
const STROKE = 1.5;

const measureGap = (one: RingPoint, other: RingPoint) => Math.hypot(one.x - other.x, one.y - other.y);
const radiusOf = ({ sizes }: RosaryRing, { ave }: RingBead) => (ave === null ? sizes.pater : sizes.ave);

/** Longueur du fil, mesurée sur le tracé lui-même : lignes droites et quarts de cercle. */
function measureCord(cord: string): number {
  let [x, y] = [0, 0];
  let length = 0;
  for (const [, command = '', values = ''] of cord.matchAll(/([MHVA])([^MHVA]*)/g)) {
    const numbers = values.trim().split(/\s+/).map(Number);
    const target = {
      M: () => ({ x: numbers[0]!, y: numbers[1]! }),
      H: () => ({ x: numbers[0]!, y }),
      V: () => ({ x, y: numbers[0]! }),
      A: () => ({ x: numbers[5]!, y: numbers[6]! }),
    }[command]!();
    const straight = Math.hypot(target.x - x, target.y - y);
    if (command !== 'M') length += command === 'A' ? (numbers[0]! * Math.PI) / 2 : straight;
    ({ x, y } = target);
  }
  return length;
}

describe.each(FRAMES)('zone de $width sur $height', (frame) => {
  const ring = describeRosaryRing(frame);

  test('la longueur calculée est celle du tracé, blanc de la croix compris', () => {
    expect(ring.length).toBeCloseTo(measureCord(ring.cord) + 2 * ring.sizes.crossGap, 6);
  });

  test('le fil s’ouvre autour de la croix, d’un blanc égal de chaque côté', () => {
    const { x, y } = ring.cross;
    expect(ring.cord.startsWith(`M${x - ring.sizes.crossGap} ${y} `)).toBe(true);
    expect(ring.cord.endsWith(` H${x + ring.sizes.crossGap}`)).toBe(true);
  });

  test('onze grains par dizaine, tous dans la zone', () => {
    expect(ring.beads).toHaveLength(55);
    expect(ring.beads.filter(({ ave }) => ave === null).map(({ decade }) => decade)).toEqual([1, 2, 3, 4, 5]);
    for (const bead of ring.beads) {
      const radius = radiusOf(ring, bead);
      expect(bead.x - radius).toBeGreaterThan(0);
      expect(bead.x + radius).toBeLessThan(frame.width);
      expect(bead.y - radius).toBeGreaterThan(0);
      expect(bead.y + radius).toBeLessThan(frame.height);
      expect(Math.hypot(bead.normal.x, bead.normal.y)).toBeCloseTo(1, 9);
    }
  });

  test('un trait se dessine en travers du fil', () => {
    for (const [index, { normal }] of ring.beads.entries()) {
      const [before, after] = [ring.beads[index - 1], ring.beads[index + 1]];
      if (before === undefined || after === undefined) continue;
      const along = normal.x * (after.x - before.x) + normal.y * (after.y - before.y);
      // Zéro sur un bord droit ; un peu plus dans un coin, où les deux voisins ne sont pas symétriques.
      expect(Math.abs(along) / measureGap(before, after)).toBeLessThan(0.6);
    }
  });

  test('aucun grain n’en touche un autre, ni la croix', () => {
    for (const [index, bead] of ring.beads.entries()) {
      const radius = radiusOf(ring, bead) + STROKE;
      expect(measureGap(bead, ring.cross)).toBeGreaterThan(radius + ring.sizes.crossGap);
      for (const other of ring.beads.slice(index + 1)) {
        expect(measureGap(bead, other)).toBeGreaterThan(radius + radiusOf(ring, other));
      }
    }
  });

  test('part de la croix, en bas au milieu, vers la gauche, et revient par la droite', () => {
    expect(ring.cross.x).toBe(frame.width / 2);
    const [first, last] = [ring.beads[0]!, ring.beads.at(-1)!];
    expect(first.x).toBeLessThan(ring.cross.x);
    expect(first.y).toBe(ring.cross.y);
    // Même blanc des deux côtés de la croix.
    expect(first.x + last.x).toBeCloseTo(frame.width, 6);
    // La troisième dizaine passe en haut.
    const middle = ring.beads.find(({ decade, ave }) => decade === 3 && ave === 5)!;
    expect(middle.y).toBeLessThan(frame.height / 2);
  });
});

test('grains à leur taille sur un téléphone courant, plus gros sur une tablette', () => {
  expect(describeRosaryRing({ width: 390, height: 660, isTablet: false }).sizes).toMatchObject({
    ave: 7,
    pater: 9.5,
  });
  expect(describeRosaryRing({ width: 700, height: 960, isTablet: true }).sizes.ave).toBeCloseTo(9.1);
});

test('une zone sans place n’arrête pas l’app', () => {
  // Premier rendu : la zone n'est pas encore mesurée.
  const { beads, sizes } = describeRosaryRing({ width: 0, height: 0, isTablet: false });
  expect(beads.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))).toBe(true);
  expect(sizes.ave).toBe(0);
});

describe('describeRingAt', () => {
  const ring = describeRosaryRing({ width: 390, height: 660, isTablet: false });
  const steps = listRosarySteps(DECADES_ONLY);
  const readStates = (index: number) => describeRingAt(ring, steps[index]!).beads.map(({ state }) => state);

  test('la lampe suit les grains un à un, et reste sur le dixième Ave au Gloria Patri', () => {
    let lit = -1;
    for (const [index, step] of steps.entries()) {
      if (step.prayer !== 'gloria-patri') lit++;
      const states = readStates(index);
      expect(states.indexOf('now')).toBe(lit);
      expect(states.filter((state) => state === 'said')).toHaveLength(lit);
      const { x, y } = ring.beads[lit]!;
      expect(describeRingAt(ring, step).lamp).toEqual({ x, y });
    }
    expect(lit).toBe(54);
  });

  test('seule la dizaine en cours est en grains', () => {
    const { beads } = describeRingAt(ring, steps[12 * 2 + 4]!);
    expect(new Set(beads.filter(({ shape }) => shape === 'bead').map(({ decade }) => decade))).toEqual(
      new Set([3]),
    );
    expect(beads.filter(({ shape }) => shape === 'bead')).toHaveLength(11);
  });

  test('avant et après les dizaines, la lampe est sur la croix', () => {
    const read = (moment: 'opening' | 'closing') => {
      const { beads, lamp } = describeRingAt(ring, { kind: 'frame', moment, prayer: 'salve-regina' });
      expect(lamp).toEqual(ring.cross);
      expect(beads.every(({ shape }) => shape === 'tick')).toBe(true);
      return [...new Set(beads.map(({ state }) => state))];
    };
    expect(read('opening')).toEqual(['next']);
    expect(read('closing')).toEqual(['said']);
  });
});
