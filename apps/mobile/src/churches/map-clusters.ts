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
  if (count < 2) return 12;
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

const cellOf = (x: number, y: number, cell: number) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;

/** Un tour : chaque rond qui en toucherait un plus gros s'y fond. */
function mergeTouching(clusters: readonly Cluster[], cell: number, scale: number) {
  const cells = new Map<string, Cluster[]>();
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

/**
 * Réunit des points. L'échelle est arrondie à un demi-cran de zoom : les ronds ne sautent pas quand la carte glisse.
 * @param scale Dp par unité projetée.
 */
export function clusterPoints(points: Iterable<ProjectedPoint>, scale: number): readonly Cluster[] {
  const rounded = 2 ** (Math.floor(Math.log2(scale) * 2) / 2);
  const cell = CELL / rounded;
  const cells = new Map<
    string,
    { x: number; y: number; count: number; id: string | null; box: ClusterBox }
  >();
  for (const { x, y, id } of points) {
    const key = cellOf(x, y, cell);
    const known = cells.get(key);
    if (known === undefined) {
      cells.set(key, { x, y, count: 1, id, box: [x, x, y, y] });
      continue;
    }
    known.x += x;
    known.y += y;
    known.count += 1;
    known.id = null;
    known.box = joinBoxes(known.box, [x, x, y, y]);
  }
  let clusters: readonly Cluster[] = [...cells.values()].map(({ x, y, count, id, box }): Cluster => ({
    x: x / count,
    y: y / count,
    count,
    id,
    box,
  }));
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const next = mergeTouching(clusters, cell, rounded);
    clusters = next.clusters;
    if (!next.hasMerged) break;
  }
  return clusters;
}

/** Tous les points d'un cadre, projetés. */
export function* projectEvery(
  lists: readonly Float64Array[],
  [south, west, north, east]: Box,
): Generator<ProjectedPoint> {
  for (const list of lists) {
    for (let index = 0; index < list.length; index += 2) {
      const lat = list[index] ?? NaN;
      if (!(lat >= south && lat <= north)) continue;
      const lon = list[index + 1] ?? NaN;
      if (lon >= west && lon <= east) yield { x: projectLon(lon), y: projectLat(lat), id: null };
    }
  }
}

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
