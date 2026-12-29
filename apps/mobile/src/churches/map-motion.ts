/**
 * Mouvement de la carte sous les doigts, compté depuis une vue de départ. Pur. Ce qui porte « worklet » tourne aussi sur le
 * fil de l'écran : la carte suit le doigt sans attendre l'app.
 */
import { projectLat } from './church-geometry.ts';
import {
  centerOn,
  describeScale,
  LIMITS,
  moveCamera,
  placePoint,
  readSeenCenter,
  type Camera,
  type MapCover,
  type MapSize,
} from './map-camera.ts';
import type { Rect } from './map-cells.ts';

/** Glissement en dp depuis le milieu, et agrandissement. */
export type Motion = { readonly x: number; readonly y: number; readonly zoom: number };

export const STILL: Motion = { x: 0, y: 0, zoom: 1 };

export type ZoomLimits = { readonly least: number; readonly most: number };
export type MotionLimits = ZoomLimits & {
  /** Glissement au plus vers le sud et vers le nord, à l'agrandissement 1. */
  readonly south: number;
  readonly north: number;
};

/** Agrandissements permis depuis une vue : ceux qui gardent la carte dans ses niveaux. */
export const describeZoomLimits = ({ reach }: Camera): ZoomLimits => ({
  least: reach / LIMITS.farthest,
  most: reach / LIMITS.closest,
});

/** Les mêmes, et jusqu'où la carte glisse : elle ne sort pas du monde. */
export function describeMotionLimits(camera: Camera, size: MapSize): MotionLimits {
  const { y, scale } = describeScale(camera, size);
  return {
    ...describeZoomLimits(camera),
    south: (projectLat(LIMITS.south) - y) * scale,
    north: (projectLat(LIMITS.north) - y) * scale,
  };
}

export function shiftMotion({ x, y, zoom }: Motion, dx: number, dy: number): Motion {
  'worklet';
  return { x: x + dx, y: y + dy, zoom };
}

/** Agrandit de `factor` ; le point (`focusX`, `focusY`), compté depuis le milieu, ne bouge pas. */
export function zoomMotion(
  { x, y, zoom }: Motion,
  focusX: number,
  focusY: number,
  factor: number,
  { least, most }: ZoomLimits,
): Motion {
  'worklet';
  const next = Math.min(most, Math.max(least, zoom * factor));
  const real = next / zoom;
  return { x: focusX - (focusX - x) * real, y: focusY - (focusY - y) * real, zoom: next };
}

/** Retient le mouvement entre le sud et le nord de la carte. */
export function holdMotion({ x, y, zoom }: Motion, { south, north }: MotionLimits): Motion {
  'worklet';
  return { x, y: Math.min(north * zoom, Math.max(south * zoom, y)), zoom };
}

/** Où tombe maintenant un dessin fait quand le mouvement en était à `start`. */
export function placeLayer(start: Motion, now: Motion): { x: number; y: number; scale: number } {
  'worklet';
  const scale = now.zoom / start.zoom;
  return { x: now.x - start.x * scale, y: now.y - start.y * scale, scale };
}

/** Mouvement qui amène à une vue, compté depuis `base`. */
export function aimAt(base: Camera, size: MapSize, camera: Camera): Motion {
  const map = describeScale(base, size);
  const zoom = describeScale(camera, size).scale / map.scale;
  const point = placePoint(map, camera);
  return { x: (size.width / 2 - point.x) * zoom, y: (size.height / 2 - point.y) * zoom, zoom };
}

/** Au plus loin où la carte glisse d'elle-même : en écrans, et en agrandissement. Plus loin, on ne verrait que du flou. */
const GLIDE = { screens: 2.2, zoom: 8 } as const;

/** Vrai si l'œil peut suivre la carte de l'un à l'autre. */
export function isGlide(now: Motion, goal: Motion, { width, height }: MapSize): boolean {
  const ratio = goal.zoom / now.zoom;
  const least = Math.min(1, ratio);
  const away = Math.hypot(goal.x - now.x * ratio, goal.y - now.y * ratio) / Math.max(1, ratio);
  return away <= GLIDE.screens * Math.max(width, height) && Math.max(ratio, 1 / least) <= GLIDE.zoom;
}

/** Dessin de la carte : la vue où il a été fait, et le mouvement d'alors. */
export type MapLayer = { readonly id: number; readonly start: Motion; readonly camera: Camera };
export type Drawing = {
  readonly layer: MapLayer;
  /** Partie du dessin que l'écran montre. */
  readonly seen: Rect;
};

/** Entre ces deux agrandissements, le dessin en cours reste assez net pour attendre que les doigts se lèvent. */
const SHARP = { least: 0.6, most: 1.9, same: 0.001 } as const;

type Followed = {
  readonly base: Camera;
  readonly size: MapSize;
  readonly motion: Motion;
  /** Vrai : la carte s'est arrêtée. */
  readonly isDone: boolean;
};

/** Dessin après un mouvement : le même s'il a seulement glissé, un neuf s'il a changé de taille. */
export function followMotion({ layer }: Drawing, { base, size, motion, isDone }: Followed): Drawing {
  const { x, y, scale } = placeLayer(layer.start, motion);
  const isBlurred = scale < SHARP.least || scale > SHARP.most;
  if (isBlurred || (isDone && Math.abs(scale - 1) > SHARP.same)) {
    const camera = moveCamera(base, size, motion.x, motion.y, motion.zoom);
    return { layer: { id: layer.id + 1, start: motion, camera }, seen: { left: 0, top: 0, ...size } };
  }
  const [width, height] = [size.width / scale, size.height / scale];
  const seen = {
    left: (size.width - width) / 2 - x / scale,
    top: (size.height - height) / 2 - y / scale,
    ...{ width, height },
  };
  return { layer, seen };
}

/** Point du dessin sous un point de l'écran. */
export function readLayerPoint(layer: MapLayer, motion: Motion, size: MapSize, left: number, top: number) {
  const { x, y, scale } = placeLayer(layer.start, motion);
  const [middle, center] = [size.width / 2, size.height / 2];
  return { x: middle + (left - middle - x) / scale, y: center + (top - center - y) / scale };
}

/** Vue où un bouton mène la carte. */
export type MapGoal = { readonly motion: Motion; readonly camera: Camera };

/** La carte pendant une promenade : ce qui se dessine, et la vue où elle s'est arrêtée. */
export type Board = {
  /** Change quand la carte saute ailleurs : les gestes repartent de zéro. */
  readonly epoch: number;
  readonly size: MapSize;
  /** Vue d'où les gestes se comptent. */
  readonly base: Camera;
  /** Dernier mouvement suivi. */
  readonly motion: Motion;
  readonly drawing: Drawing;
  /** Vue du dernier mouvement suivi. */
  readonly camera: Camera;
  /** Vue du dernier arrêt : la liste ne change pas sous le doigt. */
  readonly settled: Camera;
  /** Vue où elle glisse d'elle-même ; `null` : nulle part. */
  readonly goal: MapGoal | null;
};

export const openBoard = (camera: Camera, size: MapSize, epoch = 0): Board => ({
  ...{ epoch, size, base: camera, motion: STILL, camera, settled: camera, goal: null },
  drawing: { layer: { id: 0, start: STILL, camera }, seen: { left: 0, top: 0, ...size } },
});

const isSame = (one: Motion, other: Motion): boolean =>
  one.x === other.x && one.y === other.y && one.zoom === other.zoom;

/** La carte après un mouvement ; la même si rien n'a bougé. */
export function followBoard(board: Board, motion: Motion, isDone: boolean): Board {
  const { base, size, motion: last, camera: seen, settled } = board;
  const hasMoved = !isSame(motion, last);
  if (!hasMoved && (!isDone || (settled === seen && board.goal === null))) return board;
  const camera = hasMoved ? moveCamera(base, size, motion.x, motion.y, motion.zoom) : seen;
  const drawing = followMotion(board.drawing, { base, size, motion, isDone });
  return { ...board, motion, drawing, camera, ...(isDone && { settled: camera, goal: null }) };
}

/** La carte au bout d'un glissé. Un appui a pu l'envoyer plus loin entre-temps : elle n'est alors pas arrivée. */
export const arriveBoard = (board: Board, motion: Motion): Board =>
  followBoard(board, motion, board.goal === null || isSame(board.goal.motion, motion));

/** Mène à une vue : en glissant si l'œil peut suivre, d'un coup sinon. */
export function sendBoard(board: Board, camera: Camera, canGlide: boolean): Board {
  const motion = aimAt(board.base, board.size, camera);
  return canGlide && isGlide(board.motion, motion, board.size)
    ? { ...board, goal: { motion, camera } }
    : openBoard(camera, board.size, board.epoch + 1);
}

/** L'écran a changé de forme : une carte neuve, le même lieu au milieu de ce qui se voit. */
export function turnBoard(
  { settled, size, epoch }: Board,
  cover: MapCover,
  next: MapSize,
  nextCover: MapCover,
) {
  const middle = readSeenCenter(settled, size, cover);
  return openBoard(centerOn(middle, settled.reach, next, nextCover), next, epoch + 1);
}

/** Vue où la carte sera une fois arrêtée : des appuis répétés sur « + » s'ajoutent. */
export const readAim = ({ goal, camera }: Board): Camera => goal?.camera ?? camera;
