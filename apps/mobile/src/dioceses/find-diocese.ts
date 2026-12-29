/** Diocèse d'un point, cherché sur le téléphone. Pur. */
import type { DioceseLimits } from '@vigilia/content-schema';
import type { Point } from '../churches/church-geometry.ts';

/** Écriture des limites : dix-millièmes de degré. */
const SCALE = 10_000;
const METERS_PER_DEGREE = 111_320;
/**
 * Les limites sont simplifiées à cent mètres près : un quai, un petit port peuvent tomber juste dehors. Plus loin, le point est à
 * l'étranger ou en mer, et l'app ne nomme personne.
 */
const NEAREST_M = 150;
/**
 * Monaco, archidiocèse à part que l'app ne connaît pas, tient tout entier au bord de celui de Nice : là, un point hors des limites
 * n'est rattaché à personne.
 */
const MONACO = { lat: 43.7384, lon: 7.4246, radius: 1900 };

/** Vrai : la demi-droite qui part du point vers l'est coupe la ligne un nombre impair de fois. */
function isCrossed(line: readonly number[], { lat, lon }: Point): boolean {
  const [pointY, pointX] = [lat * SCALE, lon * SCALE];
  let y = line[0] ?? 0;
  let x = line[1] ?? 0;
  let isOdd = false;
  for (let rank = 2; rank < line.length; rank += 2) {
    const lastY = y;
    const lastX = x;
    y += line[rank] ?? 0;
    x += line[rank + 1] ?? 0;
    if (y > pointY !== lastY > pointY && lastX + ((x - lastX) * (pointY - lastY)) / (y - lastY) > pointX)
      isOdd = !isOdd;
  }
  return isOdd;
}

const NEAREST_DEGREES = NEAREST_M / METERS_PER_DEGREE;
/** Vrai : les deux bouts sont loin du même côté, donc tout le segment aussi. */
const isBeyond = (from: number, to: number): boolean =>
  Math.min(from, to) > NEAREST_DEGREES || Math.max(from, to) < -NEAREST_DEGREES;

/** Distance du point à la ligne, en mètres ; `Infinity` au-delà de `NEAREST_M`, ou un peu plus. */
function measureLine(line: readonly number[], { lat, lon }: Point): number {
  // Le point est l'origine ; un degré de longitude est plus court qu'un degré de latitude.
  const width = Math.cos((lat * Math.PI) / 180);
  let [y, x] = [0, 0];
  let [lastY, lastX] = [0, 0];
  let nearest = Infinity;
  for (let rank = 0; rank < line.length; rank += 2) {
    y += line[rank] ?? 0;
    x += line[rank + 1] ?? 0;
    const toY = y / SCALE - lat;
    const toX = (x / SCALE - lon) * width;
    // Un îlot peut n'avoir qu'un point : il compte aussi.
    if (rank === 0) [lastY, lastX] = [toY, toX];
    if (!isBeyond(lastY, toY) && !isBeyond(lastX, toX))
      nearest = Math.min(nearest, measureToOrigin([lastX, lastY], [toX, toY]));
    lastY = toY;
    lastX = toX;
  }
  return nearest * METERS_PER_DEGREE;
}

/** Vrai : le point est à Monaco, ou au ras de ses limites. */
function isAroundMonaco({ lat, lon }: Point): boolean {
  const width = Math.cos((lat * Math.PI) / 180);
  return Math.hypot(lat - MONACO.lat, (lon - MONACO.lon) * width) * METERS_PER_DEGREE <= MONACO.radius;
}

type Flat = readonly [x: number, y: number];

/** Distance de l'origine à un segment. */
function measureToOrigin([fromX, fromY]: Flat, [toX, toY]: Flat): number {
  const [stepX, stepY] = [toX - fromX, toY - fromY];
  const length = stepX ** 2 + stepY ** 2;
  const share = length === 0 ? 0 : Math.max(0, Math.min(1, -(fromX * stepX + fromY * stepY) / length));
  return Math.hypot(fromX + share * stepX, fromY + share * stepY);
}

/** Clé du diocèse où est ce point ; `null` hors des diocèses connus. */
export function findDiocese({ dioceses, lines }: DioceseLimits, point: Point): string | null {
  const crossed = lines.map((line) => isCrossed(line, point));
  const around = dioceses.find((diocese) => diocese.lines.filter((rank) => crossed[rank]).length % 2 === 1);
  if (around !== undefined) return around.id;
  if (isAroundMonaco(point)) return null;
  const distances = lines.map((line) => measureLine(line, point));
  const distanceTo = (ranks: readonly number[]) =>
    ranks.reduce((least, rank) => Math.min(least, distances[rank] ?? Infinity), Infinity);
  const [closest] = dioceses
    .map(({ id, lines: ranks }) => ({ id, distance: distanceTo(ranks) }))
    .filter(({ distance }) => distance <= NEAREST_M)
    .sort((one, other) => one.distance - other.distance);
  return closest?.id ?? null;
}
