/** Vue de la carte : ce qu'elle montre, et où tombe un lieu. Pur. */
import {
  EARTH_RADIUS,
  measureDistance,
  projectLat,
  projectLon,
  unprojectLat,
  unprojectLon,
  type Point,
} from './church-geometry.ts';
import type { Box } from './church-types.ts';

/** Centre, et demi-largeur en km. */
export type Camera = Point & { readonly reach: number };
export type MapSize = { readonly width: number; readonly height: number };

/** De quoi placer un point : centre projeté, et dp par unité projetée. */
export type MapScale = MapSize & { readonly x: number; readonly y: number; readonly scale: number };

/** Demi-largeurs en km, et latitudes, entre lesquelles la carte se promène. */
export const LIMITS = { closest: 0.5, farthest: 9000, south: -60, north: 70 } as const;

export function describeScale(camera: Camera, size: MapSize): MapScale {
  const { lat, lon, reach } = camera;
  const scale = ((size.width / 2) * EARTH_RADIUS * Math.cos((lat * Math.PI) / 180)) / reach;
  return { ...size, x: projectLon(lon), y: projectLat(lat), scale };
}

export const placeProjected = ({ width, height, x, y, scale }: MapScale, px: number, py: number) => ({
  x: width / 2 + (px - x) * scale,
  y: height / 2 - (py - y) * scale,
});

export const placePoint = (map: MapScale, { lat, lon }: Point) =>
  placeProjected(map, projectLon(lon), projectLat(lat));

/** Lieu sous un point de la carte. */
export const readPoint = ({ width, height, x, y, scale }: MapScale, left: number, top: number): Point => ({
  lat: unprojectLat(y - (top - height / 2) / scale),
  lon: unprojectLon(x + (left - width / 2) / scale),
});

/** Lieux que montre un cadre, à tant de fois sa taille. */
export function readBox(camera: Camera, size: MapSize, times = 1): Box {
  const map = describeScale(camera, size);
  const [wide, high] = [((times - 1) * size.width) / 2, ((times - 1) * size.height) / 2];
  const [first, last] = [readPoint(map, -wide, -high), readPoint(map, size.width + wide, size.height + high)];
  return [last.lat, first.lon, first.lat, last.lon];
}

const limit = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value));

export const zoomCamera = (camera: Camera, factor: number): Camera => ({
  ...camera,
  reach: limit(camera.reach * factor, LIMITS.closest, LIMITS.farthest),
});

/**
 * Carte après un geste : glissée de `dx` et `dy`, agrandie de `zoom` autour de son centre. L'échelle ne change qu'avec `zoom` :
 * plus près de l'équateur, le même écran montre plus de kilomètres.
 */
export function moveCamera(camera: Camera, size: MapSize, dx: number, dy: number, zoom: number): Camera {
  const map = describeScale(camera, size);
  const center = readPoint(map, size.width / 2 - dx / zoom, size.height / 2 - dy / zoom);
  const lat = limit(center.lat, LIMITS.south, LIMITS.north);
  const reach = ((size.width / 2) * EARTH_RADIUS * Math.cos((lat * Math.PI) / 180)) / (map.scale * zoom);
  return { lat, lon: center.lon, reach: limit(reach, LIMITS.closest, LIMITS.farthest) };
}

/** Bords de la carte que d'autres vues couvrent, en dp : le champ en haut, le panneau en bas. */
export type MapCover = {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
};
export const NO_COVER: MapCover = { top: 0, bottom: 0, left: 0, right: 0 };

const findSeenMiddle = ({ width, height }: MapSize, { top, bottom, left, right }: MapCover) => ({
  x: (left + width - right) / 2,
  y: (top + height - bottom) / 2,
});

/** Lieu au milieu de ce qui se voit de la carte. */
export function readSeenCenter(camera: Camera, size: MapSize, cover: MapCover): Point {
  const { x, y } = findSeenMiddle(size, cover);
  return readPoint(describeScale(camera, size), x, y);
}

/** Vue qui met un lieu au milieu de ce qui se voit de la carte. */
export function centerOn({ lat, lon }: Point, reach: number, size: MapSize, cover: MapCover): Camera {
  const { x, y } = findSeenMiddle(size, cover);
  return moveCamera({ lat, lon, reach }, size, x - size.width / 2, y - size.height / 2, 1);
}

/** Taille de ce qui se voit de la carte. */
export const describeSeen = (
  { width, height }: MapSize,
  { top, bottom, left, right }: MapCover,
): MapSize => ({
  width: Math.max(1, width - left - right),
  height: Math.max(1, height - top - bottom),
});

/** Une vue faite pour ce qui se voit (`reach` : la moitié de cette largeur), rendue à la carte entière. */
export const fitCamera = (camera: Camera, size: MapSize, cover: MapCover): Camera =>
  centerOn(camera, (camera.reach * size.width) / describeSeen(size, cover).width, size, cover);

/** Église la plus proche comptée dans le cadre de départ, et marge autour. */
const START = { few: 2, many: 13, lonely: 55, widest: 240, wide: 60, close: 1.6, unknown: 240 } as const;

/** Cadre de départ autour d'un lieu : une douzaine d'églises, ou les deux premières si elles sont loin. */
export function frameChurches(place: Point, points: readonly Float64Array[]): Camera {
  const distances: number[] = [];
  for (const list of points) {
    for (let index = 0; index < list.length; index += 2) {
      const lat = list[index] ?? NaN;
      if (Math.abs(lat - place.lat) < 4)
        distances.push(measureDistance({ lat, lon: list[index + 1] ?? NaN }, place));
    }
  }
  distances.sort((one, other) => one - other);
  const nth = (rank: number) => distances[Math.min(rank, distances.length - 1)] ?? START.unknown;
  const { few, many, lonely, widest, wide, close } = START;
  const reach =
    nth(few) > lonely ? Math.min(widest, nth(few) * 1.25) : Math.min(wide, Math.max(close, nth(many) * 1.1));
  return { lat: place.lat, lon: place.lon, reach };
}
