/** Noms des lieux sur la carte : les plus importants d'abord, sans rien recouvrir. Pur. */
import { FAR } from './church-directory.ts';
import { foldName } from './church-geometry.ts';
import type { MapSize } from './map-camera.ts';
import { type MapLevel } from './map-tiles.ts';

export type Frame = readonly [x: number, y: number, width: number, height: number];
export type MapName = {
  readonly name: string;
  readonly x: number;
  readonly y: number;
  /** Vrai : un quartier ou un pays, plus discret. */
  readonly isSoft: boolean;
};

export const NAME_SIZES = { strong: 13, soft: 11.5 } as const;
/** Chasse moyenne de Noto Sans, en part du corps : une estimation large suffit pour ne pas se toucher. */
const LETTER_WIDTH = 0.6;
/** Au plus de noms, et place qu'il faut à chacun, en dp carrés : un petit cadre en garde assez pour s'y retrouver. */
const NAMES = { least: 12, room: 29_000 } as const;
const SHIFTS = [0, -20, 20, -30, 30] as const;

type Candidate = MapName & { readonly rank: number };

function listCandidates(levels: readonly MapLevel[], reach: number): Candidate[] {
  return levels
    .flatMap(({ zoom, unit, tiles }) =>
      tiles.flatMap(({ tile, x, y }) =>
        (tile.n ?? []).map(([left, top, name, rank]): Candidate => {
          const far = zoom === 8 ? (reach < 14 ? 5 : 0) : zoom === 4 && reach <= FAR ? 200 : 0;
          const isSoft = zoom === 4 ? rank < 20 : zoom === 11 && rank >= 60;
          return { name, x: x + left * unit, y: y + top * unit, rank: rank + far, isSoft };
        }),
      ),
    )
    .sort((one, other) => one.rank - other.rank);
}

const isFree = (taken: readonly Frame[], [x, y, width, height]: Frame) =>
  !taken.some(
    ([left, top, wide, high]) => x < left + wide && x + width > left && y < top + high && y + height > top,
  );

export function placeNames(
  levels: readonly MapLevel[],
  reach: number,
  { width, height }: MapSize,
  marks: readonly Frame[],
  /** Cadre visible, dans un dessin qui le dépasse : aucun nom ne le chevauche. */
  visible?: Frame,
): readonly MapName[] {
  const taken: Frame[] = [...marks];
  const said = new Set<string>();
  const placed: MapName[] = [];
  const most = Math.max(NAMES.least, Math.round((width * height) / NAMES.room));
  for (const { name, x, y, isSoft } of listCandidates(levels, reach)) {
    if (placed.length >= most) break;
    const folded = foldName(name);
    const wide = name.length * LETTER_WIDTH * (isSoft ? NAME_SIZES.soft : NAME_SIZES.strong);
    const isOut = y < 12 || y > height - 12 || x < wide / 2 + 6 || x > width - wide / 2 - 6;
    if (isOut || said.has(folded) || isAcross(visible, x - wide / 2, x + wide / 2)) continue;
    const shift = SHIFTS.find(
      (down) =>
        y + down > 13 &&
        y + down < height - 13 &&
        isFree(taken, [x - wide / 2 - 4, y + down - 9, wide + 8, 18]),
    );
    if (shift === undefined) continue;
    taken.push([x - wide / 2 - 6, y + shift - 11, wide + 12, 22]);
    said.add(folded);
    placed.push({ name, x, y: y + shift, isSoft });
  }
  return placed;
}

/** Vrai si un nom passe le bord gauche ou droit du cadre : il serait coupé. */
const isAcross = (frame: Frame | undefined, left: number, right: number): boolean =>
  frame !== undefined && [frame[0], frame[0] + frame[2]].some((edge) => left < edge + 4 && right > edge - 4);

const STEPS = [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000] as const;
const LONGEST_BAR = 82;

/** Échelle : une distance ronde, et sa longueur en dp. */
export function chooseScaleBar(
  reach: number,
  width: number,
): { readonly distance: number; readonly length: number } {
  const measure = (distance: number) => ((distance / reach) * width) / 2;
  const distance = STEPS.findLast((step) => measure(step) < LONGEST_BAR) ?? STEPS[0];
  return { distance, length: measure(distance) };
}
