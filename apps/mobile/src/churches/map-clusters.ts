/** Églises serrées, réunies en un rond qui les compte. Pur. */
import { projectLat, projectLon, unprojectLat, unprojectLon, EARTH_RADIUS } from './church-geometry.ts';
import type { Box } from './church-types.ts';
import type { Camera, MapSize } from './map-camera.ts';

/** Point projeté, avec l'église qui y est si on la connaît. */
export type ProjectedPoint = { readonly x: number; readonly y: number; readonly id: string | null };

export type Cluster = {
  readonly x: number;
  readonly y: number;
  readonly count: number;
  readonly id: string | null;
  /** Ouest, est, sud, nord. */
  readonly box: readonly [number, number, number, number];
};

const CELL = 46;
const GAP = 3;
const MAX_ROUNDS = 8;

export function measureClusterRadius(count: number): number {
  if (count < 2) return 6;
  if (count < 10) return 13;
  if (count < 100) return 15;
  return count < 1000 ? 18 : 21;
}

type ClusterBox = Cluster['box'];
const joinBoxes = (one: ClusterBox, other: ClusterBox): ClusterBox => [
  Math.min(one[0], other[0]),
  Math.max(one[1], other[1]),
  Math.min(one[2], other[2]),
  Math.max(one[3], other[3]),
];

const join = (one: Cluster, other: Cluster): Cluster => {
  const count = one.count + other.count;
  return {
    x: (one.x * one.count + other.x * other.count) / count,
    y: (one.y * one.count + other.y * other.count) / count,
    ...{ count, id: null, box: joinBoxes(one.box, other.box) },
  };
};

/** Une case, en un seul nombre : au plus près, la terre entière a moins d'un demi-million de lignes. */
const COLUMN = 2 ** 20;
const cellOf = (x: number, y: number, cell: number): number =>
  Math.floor(x / cell) * COLUMN + Math.floor(y / cell);

/** Un tour : chaque rond qui en toucherait un plus gros s'y fond. */
function mergeTouching(clusters: readonly Cluster[], cell: number, scale: number) {
  const cells = new Map<number, Cluster[]>();
  const kept: Cluster[] = [];
  let hasMerged = false;
  const place = (cluster: Cluster) => {
    const key = cellOf(cluster.x, cluster.y, cell);
    cells.set(key, [...(cells.get(key) ?? []), cluster]);
    kept.push(cluster);
  };
  for (const cluster of [...clusters].sort((one, other) => other.count - one.count)) {
    const near = [-1, 0, 1].flatMap((right) =>
      [-1, 0, 1].flatMap(
        (up) => cells.get(cellOf(cluster.x + right * cell, cluster.y + up * cell, cell)) ?? [],
      ),
    );
    const reach = measureClusterRadius(cluster.count) + GAP;
    const touched = near.find(
      (other) =>
        Math.hypot(other.x - cluster.x, other.y - cluster.y) * scale <
        measureClusterRadius(other.count) + reach,
    );
    if (touched === undefined) {
      place(cluster);
      continue;
    }
    hasMerged = true;
    const key = cellOf(touched.x, touched.y, cell);
    cells.set(
      key,
      (cells.get(key) ?? []).filter((other) => other !== touched),
    );
    kept.splice(kept.indexOf(touched), 1);
    place(join(touched, cluster));
  }
  return { clusters: kept, hasMerged };
}

/** Points d'une même case. */
type Heap = { x: number; y: number; count: number; id: string | null; box: [number, number, number, number] };

/** Range des points par case, un à un et sans rien garder d'eux : une vue de loin en a plus de cent mille. */
function createHeaps(cell: number) {
  const heaps = new Map<number, Heap>();
  return {
    add: (x: number, y: number, id: string | null): void => {
      const key = cellOf(x, y, cell);
      const heap = heaps.get(key);
      if (heap === undefined) {
        heaps.set(key, { x, y, count: 1, id, box: [x, x, y, y] });
        return;
      }
      heap.x += x;
      heap.y += y;
      heap.count += 1;
      heap.id = null;
      const { box } = heap;
      if (x < box[0]) box[0] = x;
      if (x > box[1]) box[1] = x;
      if (y < box[2]) box[2] = y;
      if (y > box[3]) box[3] = y;
    },
    list: (): readonly Cluster[] =>
      [...heaps.values()].map(({ x, y, count, id, box }) => ({ x: x / count, y: y / count, count, id, box })),
  };
}

/** Réunit ce que `fill` donne. L'échelle est arrondie à un demi-cran de zoom : les ronds ne sautent pas quand la carte glisse. */
function gather(
  scale: number,
  fill: (add: ReturnType<typeof createHeaps>['add']) => void,
): readonly Cluster[] {
  const rounded = 2 ** (Math.floor(Math.log2(scale) * 2) / 2);
  const cell = CELL / rounded;
  const heaps = createHeaps(cell);
  fill(heaps.add);
  let clusters = heaps.list();
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const next = mergeTouching(clusters, cell, rounded);
    clusters = next.clusters;
    if (!next.hasMerged) break;
  }
  return clusters;
}

/**
 * Réunit des églises ouvertes.
 * @param scale Dp par unité projetée.
 */
export const clusterPoints = (points: Iterable<ProjectedPoint>, scale: number): readonly Cluster[] =>
  gather(scale, (add) => {
    for (const { x, y, id } of points) add(x, y, id);
  });

/** Réunit tous les points d'un cadre, sans ouvrir leurs églises. La longueur d'une liste se lit une fois : la relire à chaque point coûte plus que lui. */
export const clusterEvery = (
  lists: readonly Float64Array[],
  [south, west, north, east]: Box,
  scale: number,
): readonly Cluster[] =>
  gather(scale, (add) => {
    for (const list of lists) {
      for (let index = 0, end = list.length; index < end; index += 2) {
        const lat = list[index] ?? NaN;
        if (!(lat >= south && lat <= north)) continue;
        const lon = list[index + 1] ?? NaN;
        if (lon >= west && lon <= east) add(projectLon(lon), projectLat(lat), null);
      }
    }
  });

/** Vue qui montre toutes les églises d'un rond. */
export function openCluster({ box, count }: Cluster, camera: Camera, { width, height }: MapSize): Camera {
  const [west, east, south, north] = box;
  const lat = unprojectLat((south + north) / 2);
  const lon = unprojectLon((west + east) / 2);
  const half = Math.max((east - west) / 2, (((north - south) / 2) * width) / height);
  const wanted = half * EARTH_RADIUS * Math.cos((lat * Math.PI) / 180) * 1.25;
  const reach =
    count === 1 ? Math.min(40, camera.reach * 0.35) : Math.max(1.2, Math.min(wanted, camera.reach * 0.6));
  return { lat, lon, reach };
}
