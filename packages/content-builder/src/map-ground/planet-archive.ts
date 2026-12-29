/**
 * Fichier de la planète au format PMTiles 3 (https://github.com/protomaps/PMTiles, spécification) : un en-tête, des
 * répertoires, puis les tuiles. Il pèse 88 Go ; on n'en lit que les morceaux utiles.
 */
import { gunzipSync } from 'node:zlib';
import { openBytes, readVarint } from './byte-reader.ts';

export type TileAddress = { readonly zoom: number; readonly column: number; readonly row: number };

/** Lit une part du fichier. */
export type ReadRange = (from: number, length: number) => Promise<Uint8Array>;

export type PlanetArchive = {
  /** Tuiles demandées, dans l'ordre du fichier ; `null` : le fichier ne l'a pas. */
  readTiles<T extends TileAddress>(
    wanted: readonly T[],
  ): AsyncGenerator<{ readonly tile: T; readonly bytes: Uint8Array | null }>;
};

const HEADER_LENGTH = 127;
/** L'en-tête et le premier répertoire tiennent dans les 16 premiers kilo-octets : la spécification le demande. */
const HEAD_LENGTH = 16_384;
const GZIP = 2;
const VECTOR = 1;
/** Deux tuiles séparées de moins que cela se lisent ensemble ; une lecture ne dépasse pas deux mégaoctets. */
const READ = { gap: 32_768, most: 2_000_000 } as const;
const MOST_LEVELS = 4;

/** Une entrée d'un répertoire ; `run` nul : elle mène à un autre répertoire. */
type Entry = { readonly id: number; readonly run: number; readonly length: number; readonly offset: number };

/** Numéro d'une tuile : les niveaux l'un après l'autre, chacun le long d'une courbe de Hilbert. */
export function computeTileId({ zoom, column, row }: TileAddress): number {
  const side = 2 ** zoom;
  let [x, y] = [column, row];
  let id = (4 ** zoom - 1) / 3;
  for (let half = side / 2; half >= 1; half /= 2) {
    const isRight = Math.floor(x / half) % 2 === 1;
    const isLow = Math.floor(y / half) % 2 === 1;
    id += half * half * (isRight ? (isLow ? 2 : 3) : isLow ? 1 : 0);
    if (isLow) continue;
    if (isRight) [x, y] = [side - 1 - x, side - 1 - y];
    [x, y] = [y, x];
  }
  return id;
}

function readDirectory(packed: Uint8Array): Entry[] {
  const reader = openBytes(gunzipSync(packed));
  const count = readVarint(reader);
  const readColumn = () => Array.from({ length: count }, () => readVarint(reader));
  const [steps, runs, lengths, offsets] = [readColumn(), readColumn(), readColumn(), readColumn()];
  let id = 0;
  let next = 0;
  return steps.map((step, rank) => {
    id += step;
    const written = offsets[rank] ?? 0;
    const length = lengths[rank] ?? 0;
    // Zéro : juste après la précédente.
    const offset = written === 0 ? next : written - 1;
    next = offset + length;
    return { id, run: runs[rank] ?? 0, length, offset };
  });
}

function readHeader(head: Uint8Array) {
  const view = new DataView(head.buffer, head.byteOffset, head.byteLength);
  const isPlanet =
    head.length >= HEADER_LENGTH &&
    Buffer.from(head.subarray(0, 7)).toString('latin1') === 'PMTiles' &&
    [head[7], head[97], head[98], head[99]].join() === [3, GZIP, GZIP, VECTOR].join();
  if (!isPlanet) throw new Error('Ce fichier n’est pas une planète PMTiles 3 de tuiles vectorielles.');
  const readPlace = (at: number) => Number(view.getBigUint64(at, true));
  return {
    root: { offset: readPlace(8), length: readPlace(16) },
    leaves: readPlace(40),
    tiles: readPlace(56),
  };
}

type Placed<T> = { readonly tile: T; readonly offset: number; readonly length: number };

/** Lectures à faire : les tuiles qui se touchent presque, ensemble. */
function groupReads<T>(places: readonly Placed<T>[]): Placed<T>[][] {
  const groups: Placed<T>[][] = [];
  let start = 0;
  let end = -Infinity;
  for (const place of [...places].sort((one, other) => one.offset - other.offset)) {
    const last = groups.at(-1);
    const until = Math.max(end, place.offset + place.length);
    if (last === undefined || place.offset - end > READ.gap || until - start > READ.most) {
      groups.push([place]);
      start = place.offset;
      end = place.offset + place.length;
    } else {
      last.push(place);
      end = until;
    }
  }
  return groups;
}

/** Ouvre le fichier : son en-tête et son premier répertoire. */
export async function openPlanetArchive(readRange: ReadRange): Promise<PlanetArchive> {
  const head = await readRange(0, HEAD_LENGTH);
  const { root, leaves, tiles: tileStart } = readHeader(head);
  const first = readDirectory(head.subarray(root.offset, root.offset + root.length));
  let opened: { readonly offset: number; readonly entries: readonly Entry[] } | null = null;

  const find = async (id: number): Promise<Entry | null> => {
    let entries: readonly Entry[] = first;
    for (let level = 0; level < MOST_LEVELS; level++) {
      const entry = entries.findLast((own) => own.id <= id);
      if (entry === undefined) return null;
      if (entry.run > 0) return id < entry.id + entry.run ? entry : null;
      if (opened?.offset !== entry.offset) {
        const packed = await readRange(leaves + entry.offset, entry.length);
        opened = { offset: entry.offset, entries: readDirectory(packed) };
      }
      ({ entries } = opened);
    }
    throw new Error('Répertoires du fichier trop profonds.');
  };

  return {
    async *readTiles<T extends TileAddress>(wanted: readonly T[]) {
      const inOrder = wanted
        .map((tile) => ({ tile, id: computeTileId(tile) }))
        .sort((one, other) => one.id - other.id);
      const places: Placed<T>[] = [];
      for (const { tile, id } of inOrder) {
        const entry = await find(id);
        if (entry === null) yield { tile, bytes: null };
        else places.push({ tile, offset: entry.offset, length: entry.length });
      }
      for (const group of groupReads(places)) {
        const start = group[0]?.offset ?? 0;
        const end = Math.max(...group.map(({ offset, length }) => offset + length));
        const bytes = await readRange(tileStart + start, end - start);
        for (const { tile, offset, length } of group)
          yield { tile, bytes: gunzipSync(bytes.subarray(offset - start, offset - start + length)) };
      }
    },
  };
}
