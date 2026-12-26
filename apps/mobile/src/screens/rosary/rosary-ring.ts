/**
 * Chapelet dessiné : une croix, cinq grains, une médaille, puis le tour des cinq dizaines (maquette du 26 décembre
 * 2026). Pur : la place de chaque grain se calcule une fois, dans la grille du dessin.
 *
 * Le premier *Pater* est le dernier grain avant la médaille. Le *Glória Patri* n'a pas de grain : le dixième *Ave* reste
 * allumé.
 */
import { AVES_IN_DECADE, DECADES, type RosaryStep } from '../../devotions/rosary-steps.ts';

/** Fenêtre du dessin, et cercle du tour. */
export const RING_VIEW = { x: 45, y: 0, width: 230, height: 362 } as const;
export const RING_CIRCLE = { x: 160, y: 108, radius: 101 } as const;
export const RING_MEDAL = { x: 160, y: 211, rx: 8, ry: 9.5 } as const;
export const RING_CROSS = 'M160 312v44M146 326h28';
/** Fil : le tour, puis le pendant jusqu'à la croix. */
export const RING_CORD = 'M160 209A101 101 0 1 1 160.1 209M160 211V312';

/** Rayon d'un grain, et du même quand on le prie. */
const RADII = { small: { rest: 4.4, now: 7.5 }, large: { rest: 7, now: 9.5 } } as const;
const PENDANT = { top: 230, gap: 18, count: 5 } as const;
/** Blanc de chaque côté de la médaille, en grains. */
const MEDAL_GAP = 1.1;

export type BeadState = 'said' | 'now' | 'next';

export type RingBead = {
  readonly key: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly state: BeadState;
};

/** Grain qui se prie : `order` est son rang dans les cinq dizaines, de 0 à 54. */
type PlacedBead = {
  readonly order: number | null;
  readonly x: number;
  readonly y: number;
  readonly isLarge: boolean;
};

const BEADS_IN_DECADE = AVES_IN_DECADE + 1;
/** Le premier *Pater* est sur le pendant. */
const BEADS_ON_CIRCLE = DECADES.length * BEADS_IN_DECADE - 1;

function placeOnCircle(order: number): PlacedBead {
  const share = (order - 1 + MEDAL_GAP) / (BEADS_ON_CIRCLE - 1 + 2 * MEDAL_GAP);
  const angle = Math.PI / 2 + share * 2 * Math.PI;
  return {
    order,
    x: RING_CIRCLE.x + RING_CIRCLE.radius * Math.cos(angle),
    y: RING_CIRCLE.y + RING_CIRCLE.radius * Math.sin(angle),
    isLarge: order % BEADS_IN_DECADE === 0,
  };
}

/** Pendant, de la médaille à la croix : un grand grain, trois petits, un grand. */
const PENDANT_BEADS: readonly PlacedBead[] = Array.from({ length: PENDANT.count }, (_, index) => ({
  order: index === 0 ? 0 : null,
  x: RING_CIRCLE.x,
  y: PENDANT.top + PENDANT.gap * index,
  isLarge: index === 0 || index === PENDANT.count - 1,
}));

const BEADS: readonly PlacedBead[] = [
  ...PENDANT_BEADS,
  ...Array.from({ length: BEADS_ON_CIRCLE }, (_, index) => placeOnCircle(index + 1)),
];

/** Rang du grain allumé ; `-1` avant les dizaines, un rang de trop après. */
function findLitOrder(step: RosaryStep): number {
  if (step.kind === 'frame') return step.moment === 'opening' ? -1 : BEADS_ON_CIRCLE + 1;
  const ave = step.prayer === 'gloria-patri' ? AVES_IN_DECADE : (step.ave ?? 0);
  return (step.decade - 1) * BEADS_IN_DECADE + ave;
}

function selectState(order: number | null, lit: number): BeadState {
  if (order === null || order > lit) return 'next';
  return order === lit ? 'now' : 'said';
}

/** Grains à un pas ; celui qu'on prie vient en dernier, dessiné par-dessus ses voisins. */
export function describeRing(step: RosaryStep): {
  readonly beads: readonly RingBead[];
  /** Vrai avant et après les dizaines : la croix est allumée. */
  readonly isCrossLit: boolean;
} {
  const lit = findLitOrder(step);
  const beads = BEADS.map(({ order, x, y, isLarge }, index): RingBead => {
    const state = selectState(order, lit);
    const radius = RADII[isLarge ? 'large' : 'small'][state === 'now' ? 'now' : 'rest'];
    return { key: String(index), x, y, state, radius };
  });
  return {
    beads: [...beads.filter(({ state }) => state !== 'now'), ...beads.filter(({ state }) => state === 'now')],
    isCrossLit: step.kind === 'frame',
  };
}
