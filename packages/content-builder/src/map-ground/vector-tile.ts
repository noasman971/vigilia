/**
 * Lecture d'une tuile vectorielle (https://github.com/mapbox/vector-tile-spec, version 2) : ses couches, leurs formes et
 * leurs mots. Pur.
 */
import { openBytes, readVarint, type ByteReader } from './byte-reader.ts';

export type Point = readonly [x: number, y: number];
export type Shape = readonly Point[];
export type TileFeature = {
  readonly kind: 'point' | 'line' | 'polygon';
  /** Traits, contours ou points, en unités de l'app : 1 024 par côté de tuile. */
  readonly parts: readonly Shape[];
  readonly tags: Readonly<Record<string, string | number>>;
};
export type VectorTile = ReadonlyMap<string, readonly TileFeature[]>;

export const TILE_SIDE = 1024;
const KINDS = [undefined, 'point', 'line', 'polygon'] as const;
const MOVE = 1;
const CLOSE = 7;

type Field = { readonly field: number; readonly value: number; readonly block: ByteReader | null };

/** Champs d'un bloc : un nombre, ou un bloc à lire à son tour. */
function* readFields(reader: ByteReader): Generator<Field> {
  while (reader.at < reader.bytes.length) {
    const key = readVarint(reader);
    const field = Math.floor(key / 8);
    const view = new DataView(reader.bytes.buffer, reader.bytes.byteOffset);
    switch (key % 8) {
      case 0:
        yield { field, value: readVarint(reader), block: null };
        break;
      case 1:
        yield { field, value: view.getFloat64(reader.at, true), block: null };
        reader.at += 8;
        break;
      case 2: {
        const length = readVarint(reader);
        const bytes = reader.bytes.subarray(reader.at, reader.at + length);
        reader.at += length;
        yield { field, value: 0, block: openBytes(bytes) };
        break;
      }
      case 5:
        yield { field, value: view.getFloat32(reader.at, true), block: null };
        reader.at += 4;
        break;
      default:
        throw new Error('Tuile illisible : champ inconnu.');
    }
  }
}

const readText = ({ bytes }: ByteReader): string => Buffer.from(bytes).toString('utf8');
const readNumbers = (reader: ByteReader): number[] => {
  const numbers: number[] = [];
  while (reader.at < reader.bytes.length) numbers.push(readVarint(reader));
  return numbers;
};
/** Nombre signé écrit en zigzag : 0, -1, 1, -2… */
const unfold = (value: number): number => (value % 2 === 1 ? -(value + 1) / 2 : value / 2);

function readValue(block: ByteReader): string | number {
  for (const { field, value, block: inner } of readFields(block)) {
    if (inner !== null) return readText(inner);
    return field === 6 ? unfold(value) : value;
  }
  return '';
}

/** Suit la plume : des pas depuis le point précédent, d'une forme à l'autre. */
function readParts(commands: readonly number[], extent: number): Shape[] {
  const scale = TILE_SIDE / extent;
  const parts: Point[][] = [];
  let [x, y, at] = [0, 0, 0];
  while (at < commands.length) {
    const command = commands[at++] ?? 0;
    const [action, count] = [command % 8, Math.floor(command / 8)];
    if (action === CLOSE) continue;
    for (let step = 0; step < count; step++) {
      x += unfold(commands[at++] ?? 0);
      y += unfold(commands[at++] ?? 0);
      if (action === MOVE) parts.push([]);
      parts.at(-1)?.push([x * scale, y * scale]);
    }
  }
  return parts;
}

type RawFeature = { readonly pairs: number[]; readonly kind: number; readonly commands: number[] };

function readFeature(block: ByteReader): RawFeature {
  let feature: RawFeature = { pairs: [], kind: 0, commands: [] };
  for (const { field, value, block: inner } of readFields(block)) {
    if (field === 2 && inner !== null) feature = { ...feature, pairs: readNumbers(inner) };
    else if (field === 3) feature = { ...feature, kind: value };
    else if (field === 4 && inner !== null) feature = { ...feature, commands: readNumbers(inner) };
  }
  return feature;
}

function readLayer(block: ByteReader): readonly [name: string, features: readonly TileFeature[]] {
  let name = '';
  let extent = 4096;
  const [keys, values, raw]: [string[], (string | number)[], RawFeature[]] = [[], [], []];
  for (const { field, value, block: inner } of readFields(block)) {
    if (field === 5) extent = value;
    if (inner === null) continue;
    if (field === 1) name = readText(inner);
    else if (field === 2) raw.push(readFeature(inner));
    else if (field === 3) keys.push(readText(inner));
    else if (field === 4) values.push(readValue(inner));
  }
  const features = raw.flatMap(({ pairs, kind: code, commands }): TileFeature[] => {
    const kind = KINDS[code];
    if (kind === undefined) return [];
    const tags: Record<string, string | number> = {};
    for (let at = 0; at + 1 < pairs.length; at += 2)
      tags[keys[pairs[at] ?? -1] ?? ''] = values[pairs[at + 1] ?? -1] ?? '';
    return [{ kind, parts: readParts(commands, extent), tags }];
  });
  return [name, features];
}

export function readVectorTile(bytes: Uint8Array): VectorTile {
  const layers = new Map<string, readonly TileFeature[]>();
  for (const { field, block } of readFields(openBytes(bytes)))
    if (field === 3 && block !== null) layers.set(...readLayer(block));
  return layers;
}
