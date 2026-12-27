/** Chapelet dessiné d'après ses grains : un pendant et un tour de n'importe quelle longueur. Pur. */
import { RING_CIRCLE, RING_VIEW, type BeadState, type RingBead, type RingDrawing } from './rosary-ring.ts';

/** Mesures de la maquette, dans la grille du dessin. */
const RADII = { p: { rest: 4.4, now: 7.5 }, g: { rest: 7, now: 9.5 } } as const;
const PENDANT = { top: 212, gap: 18, margin: 8 } as const;
const MEDAL_Y = 211;
const CROSS_ROOM = 52;
/** Blanc de chaque côté de la médaille, en grains. */
const MEDAL_GAP = 1.1;

/**
 * Dessin à un pas donné.
 * @param beads `xgpppgmpppp…` : la croix, le pendant, la médaille, puis le tour.
 * @param pendant Grains entre la croix et la médaille.
 * @param lit Rang de chaque grain déjà allumé, dans l'ordre ; le dernier est celui qu'on prie.
 */
export function drawBeads(beads: string, pendant: number, lit: readonly number[]): RingDrawing {
  const now = lit.at(-1) ?? 0;
  const said = new Set(lit);
  const readState = (order: number): BeadState => (order === now ? 'now' : said.has(order) ? 'said' : 'next');
  const medal = pendant + 1;
  const onCircle = beads.length - medal - 1;
  const bottom = PENDANT.top + PENDANT.gap * pendant + PENDANT.margin;
  const placed = [...beads].flatMap((kind, order): readonly RingBead[] => {
    if (kind !== 'g' && kind !== 'p') return [];
    const state = readState(order);
    const radius = RADII[kind][state === 'now' ? 'now' : 'rest'];
    const bead = { key: String(order), state, radius };
    if (order < medal) {
      return [{ ...bead, x: RING_CIRCLE.x, y: PENDANT.top + PENDANT.gap * (pendant - order + 1) }];
    }
    const share = (order - medal - 1 + MEDAL_GAP) / (onCircle - 1 + 2 * MEDAL_GAP);
    const angle = Math.PI / 2 + share * 2 * Math.PI;
    return [
      {
        ...bead,
        x: RING_CIRCLE.x + RING_CIRCLE.radius * Math.cos(angle),
        y: RING_CIRCLE.y + RING_CIRCLE.radius * Math.sin(angle),
      },
    ];
  });
  return {
    // Le grain qu'on prie vient en dernier, par-dessus ses voisins.
    beads: [
      ...placed.filter(({ state }) => state !== 'now'),
      ...placed.filter(({ state }) => state === 'now'),
    ],
    cross: readState(0),
    medal: readState(medal),
    crossPath: `M160 ${bottom + 2}v44M146 ${bottom + 16}h28`,
    cordPath: `M160 209A101 101 0 1 1 160.1 209M160 ${MEDAL_Y}V${bottom + 2}`,
    height: Math.min(RING_VIEW.height, bottom + CROSS_ROOM),
  };
}
