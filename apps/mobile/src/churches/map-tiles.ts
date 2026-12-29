/** Fond de carte de la bibliothèque : tuiles OpenFreeMap simplifiées, à trois niveaux. */
import type { Library } from '../library/library-types.ts';
import { FAR } from './church-directory.ts';
import { projectLat, projectLon, type Point } from './church-geometry.ts';
import type { MapScale } from './map-camera.ts';

/** Nom sur la carte : place dans la tuile, mot, importance (petit : important). */
type TileName = readonly [x: number, y: number, name: string, rank: number];

/** Tracés SVG d'une tuile, sur 1 024 unités de côté. */
export type MapTile = {
  readonly v?: string;
  readonly e?: string;
  readonly f?: string;
  /** Routes, des plus grandes aux plus petites. */
  readonly r?: readonly string[];
  /** Frontières. */
  readonly b?: string;
  readonly n?: readonly TileName[];
};

export type PlacedTile = {
  readonly key: string;
  readonly tile: MapTile;
  readonly x: number;
  readonly y: number;
};
export type MapLevel = {
  readonly zoom: number;
  /** Dp par unité de tuile. */
  readonly unit: number;
  readonly tiles: readonly PlacedTile[];
  /** Vrai : la bibliothèque a toutes les tuiles de la vue à ce niveau. */
  readonly isWhole: boolean;
};

export const TILE_SIDE = 1024;
/** Niveau d'un fond, et demi-largeur en km jusqu'à laquelle il se montre. */
const REGION = { zoom: 8, widest: FAR } as const;
/** Le monde, les régions, les villes. */
const LEVELS = [{ zoom: 4, widest: Infinity }, REGION, { zoom: 11, widest: 14 }] as const;
const KEPT_TILES = 240;

const caches = new WeakMap<Library, Map<string, MapTile | null>>();

function readTile(library: Library, key: string): MapTile | null {
  const cache = caches.get(library) ?? new Map<string, MapTile | null>();
  caches.set(library, cache);
  const known = cache.get(key);
  if (known !== undefined) return known;
  const tile = library.readDocument(`map/${key}`) as MapTile | null;
  const [oldest] = cache.keys();
  if (cache.size >= KEPT_TILES && oldest !== undefined) cache.delete(oldest);
  cache.set(key, tile);
  return tile;
}

/**
 * Vrai si la bibliothèque a le fond de carte de ce lieu, au niveau des régions. Des ronds sur un fond nu ne diraient pas où sont
 * les églises, et le monde de loin n'a ni route ni petite ville.
 */
export function hasMapGround(library: Library, { lat, lon }: Point): boolean {
  const { zoom } = REGION;
  const side = (2 * Math.PI) / 2 ** zoom;
  const [column, row] = [(projectLon(lon) + Math.PI) / side, (Math.PI - projectLat(lat)) / side];
  return readTile(library, `${zoom}/${Math.floor(column)}/${Math.floor(row)}`) !== null;
}

/** Tuiles de la vue, d'un fond à l'autre ; ce que la bibliothèque n'a pas reste nu. */
export function readLevels(library: Library, map: MapScale, reach: number): readonly MapLevel[] {
  const { x, y, width, height, scale } = map;
  return LEVELS.filter(({ widest }) => reach <= widest).map(({ zoom }) => {
    const count = 2 ** zoom;
    const side = (2 * Math.PI) / count;
    const column = (left: number) => Math.floor((x + (left - width / 2) / scale + Math.PI) / side);
    const row = (top: number) => Math.floor((Math.PI - y + (top - height / 2) / scale) / side);
    const tiles: PlacedTile[] = [];
    let isWhole = true;
    for (let a = column(0); a <= column(width); a++) {
      for (let b = Math.max(0, row(0)); b <= Math.min(count - 1, row(height)); b++) {
        const tile = readTile(library, `${zoom}/${((a % count) + count) % count}/${b}`);
        if (tile === null) {
          isWhole = false;
          continue;
        }
        tiles.push({
          ...{ key: `${zoom}/${a}/${b}`, tile },
          x: width / 2 + (a * side - Math.PI - x) * scale,
          y: height / 2 - (Math.PI - b * side - y) * scale,
        });
      }
    }
    return { zoom, unit: (side * scale) / TILE_SIDE, tiles, isWhole };
  });
}

/** Largeur des routes, en dp, selon le fond et la vue. */
export function measureRoads(zoom: number, reach: number): readonly number[] {
  if (zoom === 4) return [];
  const widths = zoom === 8 ? [1.7, 1] : [2.8, 2.1, 1.5, 0.8];
  const ratio =
    zoom === 8 ? (reach > 110 ? 0.6 : reach > 45 ? 1 : 1.5) : reach > 8 ? 1 : reach > 4 ? 1.5 : 2.3;
  return widths.map((width) => width * ratio);
}
