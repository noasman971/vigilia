/**
 * Tour du chapelet : un fil à coins ronds au bord de la page, depuis la croix, en bas, dans le sens des aiguilles
 * d'une montre (maquette C). Pur : tout se calcule, car `getPointAtLength` n'existe pas dans React Native.
 *
 * Cinquante-cinq grains : le *Glória Patri* n'en a pas, la lampe reste sur le dixième *Ave*.
 */
import { AVES_IN_DECADE, DECADES, type Decade, type RosaryStep } from '../../devotions/rosary-steps.ts';

export type RingPoint = { readonly x: number; readonly y: number };

/** Point du fil. `normal` : direction en travers du fil, de longueur 1, pour dessiner un trait. */
export type CordPoint = RingPoint & { readonly normal: RingPoint };

/** Grain ; `ave` vaut `null` pour le *Pater*. */
export type RingBead = CordPoint & { readonly decade: Decade; readonly ave: number | null };

/** Mesures du dessin, en dp. */
export type RingSizes = {
  /** Rayon d'un *Ave*. */
  readonly ave: number;
  /** Demi-diagonale du losange d'un *Pater*. */
  readonly pater: number;
  /** Demi-longueur des traits, hors de la dizaine en cours. */
  readonly aveTick: number;
  readonly paterTick: number;
  /** Rayon de l'anneau de la lampe. */
  readonly lampRing: number;
  /** Blanc du fil de chaque côté de la croix. Un blanc, et non un disque de fond : la lueur passe derrière. */
  readonly crossGap: number;
};

export type RosaryRing = {
  /** Tracé du fil, pour l'attribut `d` d'un `Path`. */
  readonly cord: string;
  readonly length: number;
  readonly cross: RingPoint;
  readonly beads: readonly RingBead[];
  readonly sizes: RingSizes;
};

/** Zone du tour, barres ôtées, en dp. */
export type RingFrame = {
  readonly width: number;
  readonly height: number;
  /** `ScreenShape.isTablet` : fil plus loin du bord, grains plus gros. */
  readonly isTablet: boolean;
};

const CORNER_RADIUS = 26;
const CROSS_GAP = 13;
const PHONE = { inset: 19, beadScale: 1, lampRing: 12.5 } as const;
const TABLET = { inset: 40, beadScale: 1.3, lampRing: 16 } as const;
/** Distance du fil au bord de la zone, en dp. */
export const selectRingInset = (isTablet: boolean): number => (isTablet ? TABLET : PHONE).inset;

/** À l'échelle 1. */
const BEAD = { ave: 7, pater: 9.5, aveTick: 3.5, paterTick: 7 } as const;
/** Blanc gardé entre deux grains, contour compris. */
const BEAD_GAP = 2.5;
/** Dans un coin, deux grains sont plus près que le fil ne le dit. */
const CORNER_SHORTENING = 0.97;

/**
 * Blancs entre deux grains, en pas d'un *Ave* à l'autre. La maquette laissait moins de place à la croix après le
 * dernier grain qu'avant le premier : ici, les deux blancs sont égaux.
 */
const GAPS = { ave: 1, aroundPater: 1.35, aroundCross: 1.7 } as const;

/** Morceau du fil. `at` reçoit une distance comptée depuis le début du morceau. */
type Stretch = { readonly length: number; at(distance: number): CordPoint };

const createLine = (from: RingPoint, to: RingPoint): Stretch => {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const direction =
    length === 0 ? { x: 0, y: 0 } : { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
  return {
    length,
    at: (distance) => ({
      x: from.x + direction.x * distance,
      y: from.y + direction.y * distance,
      normal: { x: -direction.y, y: direction.x },
    }),
  };
};

/** Quart de cercle, dans le sens des aiguilles d'une montre. Angles en quarts de tour, 0 à droite, 1 en bas. */
const createCorner = (center: RingPoint, radius: number, firstQuarter: number): Stretch => ({
  length: (radius * Math.PI) / 2,
  at(distance) {
    const angle = (firstQuarter * Math.PI) / 2 + (radius === 0 ? 0 : distance / radius);
    const normal = { x: Math.cos(angle), y: Math.sin(angle) };
    return { x: center.x + radius * normal.x, y: center.y + radius * normal.y, normal };
  },
});

/** Rectangle du fil : ses bords, et le rayon de ses coins. */
type CordBox = {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  readonly radius: number;
  readonly middle: number;
};

function describeBox({ width, height }: RingFrame, inset: number): CordBox {
  const [left, top] = [inset, inset];
  const [right, bottom] = [Math.max(left, width - inset), Math.max(top, height - inset)];
  const radius = Math.min(CORNER_RADIUS, (right - left) / 2, (bottom - top) / 2);
  return { left, right, top, bottom, radius, middle: (left + right) / 2 };
}

/** Morceaux du fil, depuis la croix : vers la gauche, puis en montant. */
function listStretches({ left, right, top, bottom, radius, middle }: CordBox): Stretch[] {
  const [innerLeft, innerRight] = [left + radius, right - radius];
  const [innerTop, innerBottom] = [top + radius, bottom - radius];
  return [
    createLine({ x: middle, y: bottom }, { x: innerLeft, y: bottom }),
    createCorner({ x: innerLeft, y: innerBottom }, radius, 1),
    createLine({ x: left, y: innerBottom }, { x: left, y: innerTop }),
    createCorner({ x: innerLeft, y: innerTop }, radius, 2),
    createLine({ x: innerLeft, y: top }, { x: innerRight, y: top }),
    createCorner({ x: innerRight, y: innerTop }, radius, 3),
    createLine({ x: right, y: innerTop }, { x: right, y: innerBottom }),
    createCorner({ x: innerRight, y: innerBottom }, radius, 0),
    createLine({ x: innerRight, y: bottom }, { x: middle, y: bottom }),
  ];
}

/** Tracé du fil, ouvert autour de la croix. */
function writeCord({ left, right, top, bottom, radius, middle }: CordBox): string {
  const gap = Math.min(CROSS_GAP, middle - left - radius);
  const turnTo = (x: number, y: number) => `A${radius} ${radius} 0 0 1 ${x} ${y}`;
  return [
    `M${middle - gap} ${bottom}`,
    `H${left + radius}`,
    turnTo(left, bottom - radius),
    `V${top + radius}`,
    turnTo(left + radius, top),
    `H${right - radius}`,
    turnTo(right, top + radius),
    `V${bottom - radius}`,
    turnTo(right - radius, bottom),
    `H${middle + gap}`,
  ].join(' ');
}

const measureLength = (stretches: readonly Stretch[]): number =>
  stretches.reduce((sum, { length }) => sum + length, 0);

/** Point du fil à cette distance de la croix. */
function findPoint(stretches: readonly Stretch[], distance: number): CordPoint {
  let rest = distance;
  for (const stretch of stretches.slice(0, -1)) {
    if (rest <= stretch.length) return stretch.at(rest);
    rest -= stretch.length;
  }
  const last = stretches.at(-1);
  if (last === undefined) throw new Error('Tour du chapelet sans fil.');
  return last.at(Math.min(rest, last.length));
}

type PlacedBead = Pick<RingBead, 'decade' | 'ave'> & { readonly offset: number };

/** Grains et leur place, en pas depuis la croix ; `total` : le tour entier. */
function listOffsets(): { readonly placed: readonly PlacedBead[]; readonly total: number } {
  const placed: PlacedBead[] = [];
  let offset: number = GAPS.aroundCross;
  for (const decade of DECADES) {
    for (let rank = 0; rank <= AVES_IN_DECADE; rank++) {
      if (placed.length > 0) offset += rank <= 1 ? GAPS.aroundPater : GAPS.ave;
      placed.push({ decade, ave: rank === 0 ? null : rank, offset });
    }
  }
  return { placed, total: offset + GAPS.aroundCross };
}

/** Grains plus petits quand la zone est basse : ils ne se touchent jamais. */
function describeSizes(aveStep: number, { beadScale, lampRing }: typeof PHONE | typeof TABLET): RingSizes {
  const room = (aveStep * CORNER_SHORTENING - BEAD_GAP) / (2 * BEAD.ave);
  const scale = Math.max(0, Math.min(beadScale, room));
  return {
    ave: BEAD.ave * scale,
    pater: BEAD.pater * scale,
    aveTick: BEAD.aveTick * scale,
    paterTick: BEAD.paterTick * scale,
    lampRing,
    crossGap: CROSS_GAP,
  };
}

/** Tour du chapelet pour une zone de cette taille. */
export function describeRosaryRing(frame: RingFrame): RosaryRing {
  const look = frame.isTablet ? TABLET : PHONE;
  const box = describeBox(frame, look.inset);
  const stretches = listStretches(box);
  const length = measureLength(stretches);
  const { placed, total } = listOffsets();
  const aveStep = length / total;
  return {
    cord: writeCord(box),
    length,
    cross: { x: box.middle, y: box.bottom },
    beads: placed.map(({ decade, ave, offset }) => ({
      ...findPoint(stretches, offset * aveStep),
      decade,
      ave,
    })),
    sizes: describeSizes(aveStep, look),
  };
}

/** Grain à dessiner. Seule la dizaine en cours a des grains ; le reste du tour est en traits. */
export type RingBeadView = RingBead & {
  readonly shape: 'bead' | 'tick';
  readonly state: 'said' | 'now' | 'next';
};

const BEADS_IN_DECADE = AVES_IN_DECADE + 1;

/** Rang du grain éclairé ; avant les dizaines, -1 ; après elles, le nombre de grains. */
function findLitBead(step: RosaryStep, count: number): number {
  if (step.kind === 'frame') return step.moment === 'opening' ? -1 : count;
  const rank = step.prayer === 'pater' ? 0 : (step.ave ?? AVES_IN_DECADE);
  return (step.decade - 1) * BEADS_IN_DECADE + rank;
}

/** Grains et place de la lampe à ce pas. Avant et après les dizaines, la lampe est sur la croix. */
export function describeRingAt(
  { beads, cross }: RosaryRing,
  step: RosaryStep,
): { readonly beads: readonly RingBeadView[]; readonly lamp: RingPoint } {
  const lit = findLitBead(step, beads.length);
  const views = beads.map((bead, index): RingBeadView => ({
    ...bead,
    shape: step.kind === 'decade' && step.decade === bead.decade ? 'bead' : 'tick',
    state: index === lit ? 'now' : index < lit ? 'said' : 'next',
  }));
  const { x, y } = beads[lit] ?? cross;
  return { beads: views, lamp: { x, y } };
}
