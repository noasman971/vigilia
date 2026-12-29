// Petites tuiles et petite planète écrites pour les tests, dans les deux formats que lit la commande.
import { gzipSync } from 'node:zlib';
import { computeTileId, type TileAddress } from '../../src/map-ground/planet-archive.ts';

type Point = readonly [x: number, y: number];
export type FixtureFeature = {
  readonly kind: 'point' | 'line' | 'polygon';
  readonly parts: readonly (readonly Point[])[];
  readonly tags?: Readonly<Record<string, string | number>>;
};
export type FixtureLayers = Readonly<Record<string, readonly FixtureFeature[]>>;

function writeVarint(value: number): number[] {
  const bytes: number[] = [];
  let rest = value;
  while (rest > 127) {
    bytes.push((rest % 128) + 128);
    rest = Math.floor(rest / 128);
  }
  return [...bytes, rest];
}
const writeVarints = (values: readonly number[]): number[] => values.flatMap(writeVarint);
const writeBlock = (field: number, bytes: readonly number[]): number[] => [
  ...writeVarints([field * 8 + 2, bytes.length]),
  ...bytes,
];
const writeText = (field: number, text: string): number[] => writeBlock(field, [...Buffer.from(text)]);
const zigzag = (value: number): number => (value < 0 ? -2 * value - 1 : 2 * value);

const KINDS = { point: 1, line: 2, polygon: 3 } as const;

function writeGeometry({ kind, parts }: FixtureFeature): number[] {
  const commands: number[] = [];
  let [lastX, lastY] = [0, 0];
  const move = ([x, y]: Point): number[] => {
    const step = [zigzag(x - lastX), zigzag(y - lastY)];
    [lastX, lastY] = [x, y];
    return step;
  };
  for (const [first, ...others] of parts) {
    if (first === undefined) continue;
    commands.push(1 + 8, ...move(first));
    if (others.length > 0) commands.push(2 + 8 * others.length, ...others.flatMap(move));
    if (kind === 'polygon') commands.push(7 + 8);
  }
  return commands;
}

/** Une tuile au format « vector tile » de Mapbox, 4 096 unités de côté. */
export function writeVectorTile(layers: FixtureLayers): Uint8Array {
  const bytes = Object.entries(layers).flatMap(([name, features]) => {
    const keys = [...new Set(features.flatMap(({ tags = {} }) => Object.keys(tags)))];
    const values = [...new Set(features.flatMap(({ tags = {} }) => Object.values(tags)))];
    const written = features.flatMap((feature) => {
      const pairs = Object.entries(feature.tags ?? {}).flatMap(([key, value]) => [
        keys.indexOf(key),
        values.indexOf(value),
      ]);
      return writeBlock(2, [
        ...writeBlock(2, writeVarints(pairs)),
        ...writeVarints([3 * 8, KINDS[feature.kind]]),
        ...writeBlock(4, writeVarints(writeGeometry(feature))),
      ]);
    });
    return writeBlock(3, [
      ...writeText(1, name),
      ...written,
      ...keys.flatMap((key) => writeText(3, key)),
      ...values.flatMap((value) =>
        writeBlock(4, typeof value === 'string' ? writeText(1, value) : writeVarints([4 * 8, value])),
      ),
      ...writeVarints([5 * 8, 4096]),
    ]);
  });
  return Uint8Array.from(bytes);
}

type Entry = { readonly id: number; readonly run: number; readonly length: number; readonly offset: number };

function writeDirectory(entries: readonly Entry[]): Uint8Array {
  const steps = entries.map(({ id }, rank) => id - (entries[rank - 1]?.id ?? 0));
  const offsets = entries.map(({ offset }, rank) => {
    const before = entries[rank - 1];
    return before !== undefined && before.offset + before.length === offset ? 0 : offset + 1;
  });
  return gzipSync(
    Uint8Array.from(
      writeVarints([
        entries.length,
        ...steps,
        ...entries.map(({ run }) => run),
        ...entries.map(({ length }) => length),
        ...offsets,
      ]),
    ),
  );
}

/** Une planète au format PMTiles 3 : ses tuiles derrière un seul sous-répertoire, comme dans le vrai fichier. */
export function writePlanet(tiles: readonly (TileAddress & { readonly bytes: Uint8Array })[]): Uint8Array {
  const sorted = tiles
    .map((tile) => ({ id: computeTileId(tile), packed: gzipSync(tile.bytes) }))
    .sort((one, other) => one.id - other.id);
  let offset = 0;
  const entries = sorted.map(({ id, packed }): Entry => {
    const entry = { id, run: 1, length: packed.length, offset };
    offset += packed.length;
    return entry;
  });
  const leaf = writeDirectory(entries);
  const root = writeDirectory([{ id: 0, run: 0, length: leaf.length, offset: 0 }]);
  const header = Buffer.alloc(127);
  header.write('PMTiles');
  header[7] = 3;
  const places = [
    127,
    root.length,
    0,
    0,
    127 + root.length,
    leaf.length,
    127 + root.length + leaf.length,
    offset,
  ];
  places.forEach((value, rank) => header.writeBigUInt64LE(BigInt(value), 8 + 8 * rank));
  header.set([1, 2, 2, 1], 96);
  return Uint8Array.from(Buffer.concat([header, root, leaf, ...sorted.map(({ packed }) => packed)]));
}
