/** Distances et points de la carte. Pur. */
import { dropCommonAccents, dropOtherAccents } from '../search/accents.ts';

export type Point = { readonly lat: number; readonly lon: number };

const RADIAN = Math.PI / 180;
export const EARTH_RADIUS = 6371;

/** Distance entre deux lieux, en km. */
export function measureDistance(one: Point, other: Point): number {
  const half =
    Math.sin(((one.lat - other.lat) * RADIAN) / 2) ** 2 +
    Math.cos(other.lat * RADIAN) *
      Math.cos(one.lat * RADIAN) *
      Math.sin(((one.lon - other.lon) * RADIAN) / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(half));
}

/** « 800 m », « 2,3 km », « 45 km ». */
export function writeDistance(distance: number): string {
  if (distance < 1) return `${Math.round(distance * 10) * 100} m`;
  return `${distance < 10 ? distance.toFixed(1).replace('.', ',') : Math.round(distance)} km`;
}

/** Nom sans accents ni capitales, pour chercher et comparer. */
export const foldName = (name: string): string =>
  dropOtherAccents(dropCommonAccents(name.normalize('NFD')))
    .toLowerCase()
    .replaceAll('æ', 'ae')
    .replaceAll('œ', 'oe');

/** Le même, un seul blanc entre les mots. */
export const foldWords = (name: string): string =>
  foldName(name)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** `foldWords` de chaque nom, d'un seul coup : mille fois moins d'appels, pour des dizaines de milliers de villes. */
export function foldEach(names: readonly string[]): string[] {
  if (names.length === 0) return [];
  const folded = foldName(names.map((name) => name.replaceAll('\n', ' ')).join('\n'));
  return folded
    .replace(/[^\p{L}\p{N}\n]+/gu, ' ')
    .split('\n')
    .map((name) => name.trim());
}

/** Octets écrits en base64, un par caractère. Un texte abîmé n'en donne aucun. */
function decodeBytes(text: string): string {
  try {
    return atob(text);
  } catch {
    return '';
  }
}

/** Points écrits en base64 : latitude puis longitude, sur seize bits chacune, l'octet faible d'abord. */
export function decodePoints(text: string): Float64Array {
  const bytes = decodeBytes(text);
  const points = new Float64Array(Math.floor(bytes.length / 4) * 2);
  const readNumber = (at: number) => bytes.charCodeAt(at) | (bytes.charCodeAt(at + 1) << 8);
  for (let index = 0, end = points.length; index < end; index += 2) {
    points[index] = (readNumber(2 * index) / 65535) * 180 - 90;
    points[index + 1] = (readNumber(2 * index + 2) / 65535) * 360 - 180;
  }
  return points;
}

/** Projection de la carte : la même que ses tuiles. */
export const projectLon = (lon: number): number => lon * RADIAN;
export const projectLat = (lat: number): number => Math.log(Math.tan(Math.PI / 4 + (lat * RADIAN) / 2));
export const unprojectLat = (y: number): number => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / RADIAN;
export const unprojectLon = (x: number): number => x / RADIAN;
