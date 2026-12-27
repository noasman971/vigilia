/**
 * Chapelet dessiné : une croix, cinq grains, une médaille, puis le tour des cinq dizaines (maquette du 26 décembre
 * 2026). Pur : la place de chaque grain se calcule une fois, dans la grille du dessin.
 *
 * Le premier *Pater* est le dernier grain avant la médaille. Le rang du grain allumé vient du pas (`rosary-steps.ts`).
 */
import { BEADS_IN_DECADE, CROSS_BEAD, FIRST_DECADE_BEAD, MEDAL_BEAD } from '../../devotions/rosary-steps.ts';

/** Fenêtre du dessin, et cercle du tour. */
export const RING_VIEW = { x: 45, y: 0, width: 230, height: 362 } as const;
export const RING_CIRCLE = { x: 160, y: 108, radius: 101 } as const;
export const RING_MEDAL = { x: 160, y: 211, rx: 8, ry: 9.5 } as const;
export const RING_CROSS = 'M160 312v44M146 326h28';
/** Fil : le tour, puis le pendant jusqu'à la croix. */
export const RING_CORD = 'M160 209A101 101 0 1 1 160.1 209M160 211V312';

/** Rayon d'un grain, et du même quand on le prie. */
const RADII = { small: { rest: 4.4, now: 7.5 }, large: { rest: 7, now: 9.5 } } as const;
const PENDANT = { top: 230, gap: 18 } as const;
/** Blanc de chaque côté de la médaille, en grains. */
const MEDAL_GAP = 1.1;

/** Chapelet à dessiner : ses grains, sa croix et son fil. */
export type RingDrawing = {
  readonly beads: readonly RingBead[];
  readonly cross: BeadState;
  readonly medal: BeadState;
  readonly crossPath: string;
  readonly cordPath: string;
  /** Hauteur dans la grille du dessin. */
  readonly height: number;
};

export type BeadState = 'said' | 'now' | 'next';

export type RingBead = {
  readonly key: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly state: BeadState;
};

/** Grain à sa place ; `order` : son rang dans l'ordre où le chapelet se prie. */
type PlacedBead = {
  readonly order: number;
  readonly x: number;
  readonly y: number;
  readonly isLarge: boolean;
};

const FIRST_CIRCLE_BEAD = FIRST_DECADE_BEAD + 1;
const BEADS_ON_CIRCLE = MEDAL_BEAD - FIRST_CIRCLE_BEAD;

/** Pendant, de la croix à la médaille : un grand grain, trois petits, un grand. */
const PENDANT_BEADS: readonly PlacedBead[] = Array.from({ length: FIRST_DECADE_BEAD }, (_, index) => ({
  order: index + 1,
  x: RING_CIRCLE.x,
  y: PENDANT.top + PENDANT.gap * (FIRST_DECADE_BEAD - 1 - index),
  isLarge: index === 0 || index === FIRST_DECADE_BEAD - 1,
}));

function placeOnCircle(index: number): PlacedBead {
  const share = (index + MEDAL_GAP) / (BEADS_ON_CIRCLE - 1 + 2 * MEDAL_GAP);
  const angle = Math.PI / 2 + share * 2 * Math.PI;
  const order = FIRST_CIRCLE_BEAD + index;
  return {
    order,
    x: RING_CIRCLE.x + RING_CIRCLE.radius * Math.cos(angle),
    y: RING_CIRCLE.y + RING_CIRCLE.radius * Math.sin(angle),
    isLarge: (order - FIRST_DECADE_BEAD) % BEADS_IN_DECADE === 0,
  };
}

const BEADS: readonly PlacedBead[] = [
  ...PENDANT_BEADS,
  ...Array.from({ length: BEADS_ON_CIRCLE }, (_, index) => placeOnCircle(index)),
];

const selectState = (order: number, lit: number): BeadState =>
  order === lit ? 'now' : order < lit ? 'said' : 'next';

/**
 * Le chapelet quand un grain est allumé ; ce grain vient en dernier, dessiné par-dessus ses voisins.
 * @param lit Rang du grain : la croix, un grain, ou la médaille.
 */
export function describeRing(lit: number): RingDrawing {
  const beads = BEADS.map(({ order, x, y, isLarge }): RingBead => {
    const state = selectState(order, lit);
    const radius = RADII[isLarge ? 'large' : 'small'][state === 'now' ? 'now' : 'rest'];
    return { key: String(order), x, y, state, radius };
  });
  return {
    beads: [...beads.filter(({ state }) => state !== 'now'), ...beads.filter(({ state }) => state === 'now')],
    cross: selectState(CROSS_BEAD, lit),
    medal: selectState(MEDAL_BEAD, lit),
    ...{ crossPath: RING_CROSS, cordPath: RING_CORD, height: RING_VIEW.height },
  };
}
