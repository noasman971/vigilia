/** Distances et points de la carte. Pur. */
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

const NO_BREAK_SPACE = String.fromCharCode(0xa0);

/** « 800 m », « 2,3 km », « 45 km » : le nombre et son unité restent sur la même ligne. */
export function writeDistance(distance: number): string {
  const hundreds = Math.round(distance * 10);
  if (hundreds < 10) return `${hundreds * 100}${NO_BREAK_SPACE}m`;
  const count = distance < 10 ? distance.toFixed(1).replace('.', ',') : Math.round(distance);
  return `${count}${NO_BREAK_SPACE}km`;
}

/** Nom sans accents ni capitales, pour chercher et comparer. */
export const foldName = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase()
    .replace(/æ/gu, 'ae')
    .replace(/œ/gu, 'oe');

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

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const DIGITS = new Map([...ALPHABET].map((letter, value) => [letter.charCodeAt(0), value]));

/** Points écrits en base64 : latitude puis longitude, sur seize bits chacune. */
export function decodePoints(text: string): Float64Array {
  const bytes = new Uint8Array(Math.floor((text.replace(/=+$/u, '').length * 3) / 4));
  let bits = 0;
  let held = 0;
  let at = 0;
  for (let index = 0; index < text.length && at < bytes.length; index++) {
    held = (held << 6) | (DIGITS.get(text.charCodeAt(index)) ?? 0);
    bits += 6;
    if (bits < 8) continue;
    bits -= 8;
    bytes[at++] = (held >> bits) & 255;
    held &= (1 << bits) - 1;
  }
  const view = new DataView(bytes.buffer);
  const points = new Float64Array(Math.floor(bytes.length / 4) * 2);
  for (let index = 0; index < points.length; index += 2) {
    points[index] = (view.getUint16(2 * index, true) / 65535) * 180 - 90;
    points[index + 1] = (view.getUint16(2 * index + 2, true) / 65535) * 360 - 180;
  }
  return points;
}

/** Projection de la carte : la même que ses tuiles. */
export const projectLon = (lon: number): number => lon * RADIAN;
export const projectLat = (lat: number): number => Math.log(Math.tan(Math.PI / 4 + (lat * RADIAN) / 2));
export const unprojectLat = (y: number): number => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / RADIAN;
export const unprojectLon = (x: number): number => x / RADIAN;
