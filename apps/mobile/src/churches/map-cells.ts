/**
 * Le fond de carte par carreaux. Quand on glisse, seuls ceux qui entrent se dessinent ; les autres suivent le doigt sans se
 * refaire. Une tuile de la bibliothèque est souvent bien plus grande qu'un carreau : chacun n'en reçoit que les tracés qui le
 * touchent. Pur.
 */
import type { Library } from '../library/library-types.ts';
import type { MapScale } from './map-camera.ts';
import { readLevels, type MapLevel, type MapTile } from './map-tiles.ts';

/** Côté d'un carreau, en dp. */
export const CELL = 256;

/** Coin d'un carreau, en dp, depuis le coin de la vue où le dessin a commencé. */
export type Cell = { readonly key: string; readonly left: number; readonly top: number };
export type Rect = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

/** Carreaux d'une vue et de son bord, les plus proches du milieu d'abord. */
export function listCells({ left, top, width, height }: Rect, margin: number): readonly Cell[] {
  const cells: (Cell & { readonly away: number })[] = [];
  const last = { left: left + width + margin, top: top + height + margin };
  for (let x = Math.floor((left - margin) / CELL) * CELL; x < last.left; x += CELL) {
    for (let y = Math.floor((top - margin) / CELL) * CELL; y < last.top; y += CELL) {
      const away = Math.hypot(x + CELL / 2 - left - width / 2, y + CELL / 2 - top - height / 2);
      cells.push({ key: `${x / CELL} ${y / CELL}`, left: x, top: y, away });
    }
  }
  return cells.sort((one, other) => one.away - other.away);
}

type PathBox = readonly [left: number, top: number, right: number, bottom: number];
export type PathPiece = { readonly d: string; readonly box: PathBox };

/** Coupe un tracé du fond (« M » absolu, puis « l » relatifs) à chaque « M ». */
export function cutPath(d: string): readonly PathPiece[] {
  return d
    .split(/(?=M)/u)
    .filter((piece) => piece !== '')
    .map((piece) => {
      const steps = piece.match(/-?\d+(?:\.\d+)?/gu)?.map(Number) ?? [];
      let [x, y] = [steps[0] ?? 0, steps[1] ?? 0];
      let [west, north, east, south] = [x, y, x, y];
      for (let index = 2; index + 1 < steps.length; index += 2) {
        x += steps[index] ?? 0;
        y += steps[index + 1] ?? 0;
        west = Math.min(west, x);
        north = Math.min(north, y);
        east = Math.max(east, x);
        south = Math.max(south, y);
      }
      return { d: piece, box: [west, north, east, south] };
    });
}

type CutTile = {
  readonly v: readonly PathPiece[];
  readonly e: readonly PathPiece[];
  readonly f: readonly PathPiece[];
  readonly b: readonly PathPiece[];
  readonly r: readonly (readonly PathPiece[])[];
};
const cutTiles = new WeakMap<MapTile, CutTile>();

function cutTile(tile: MapTile): CutTile {
  const known = cutTiles.get(tile);
  if (known !== undefined) return known;
  const cut = (d = '') => cutPath(d);
  const pieces = {
    ...{ v: cut(tile.v), e: cut(tile.e), f: cut(tile.f), b: cut(tile.b) },
    r: (tile.r ?? []).map(cut),
  };
  cutTiles.set(tile, pieces);
  return pieces;
}

/** Le plus large des traits dépasse son tracé d'autant, en dp. */
const LINE_MARGIN = 6;

/** Ce qu'une tuile montre dans un cadre, en unités de la tuile. */
function clipTile(tile: MapTile, [left, top, right, bottom]: PathBox): MapTile {
  const pick = (pieces: readonly PathPiece[]): string =>
    pieces
      .filter(({ box }) => box[0] <= right && box[2] >= left && box[1] <= bottom && box[3] >= top)
      .map(({ d }) => d)
      .join('');
  const { v, e, f, b, r } = cutTile(tile);
  return { v: pick(v), e: pick(e), f: pick(f), b: pick(b), r: r.map(pick) };
}

/** Une partie d'un dessin, à la même échelle. */
export const describeRect = (map: MapScale, { left, top, width, height }: Rect): MapScale => ({
  ...{ width, height, scale: map.scale },
  x: map.x + (left + width / 2 - map.width / 2) / map.scale,
  y: map.y - (top + height / 2 - map.height / 2) / map.scale,
});

/** Fonds d'un carreau, du plus large au plus fin. Sous un fond entier, rien ne se dessine : il cacherait tout. */
export function readCell(library: Library, map: MapScale, reach: number, cell: Cell): readonly MapLevel[] {
  const levels = readLevels(library, describeRect(map, { ...cell, width: CELL, height: CELL }), reach);
  const first = levels.findLastIndex(({ isWhole }) => isWhole);
  return levels
    .slice(Math.max(0, first))
    .filter(({ tiles }) => tiles.length > 0)
    .map((level) => {
      const margin = LINE_MARGIN / level.unit;
      const tiles = level.tiles.map(({ tile, ...place }) => {
        const [left, top] = [-place.x / level.unit, -place.y / level.unit];
        const side = CELL / level.unit;
        const frame = [left - margin, top - margin, left + side + margin, top + side + margin] as const;
        return { ...place, tile: clipTile(tile, frame) };
      });
      return { ...level, tiles };
    });
}
