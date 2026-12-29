/**
 * Limites allégées pour le téléphone. Les morceaux d'une même frontière sont d'abord mis bout à bout, puis simplifiés ensemble :
 * deux diocèses voisins gardent exactement la même ligne. Pur.
 */
import type { DioceseLimits, DioceseOutline } from '@vigilia/content-schema';
import type { DioceseEntry } from './french-dioceses.ts';
import { correctOwners, findUnsettled, toggleOwner } from './limit-corrections.ts';
import type { LimitCorrection, OwnedLine } from './limit-corrections.ts';
import type { LimitsDownload, MapLine, Point } from './limits-download.ts';

/** Écart toléré, en mètres : bien moins que ce que la position approchée d'un téléphone laisse déjà d'incertain. */
const TOLERANCE_M = 100;
/** Un îlot plus petit que cela, en mètres, ne se dessine pas. Le Mont-Saint-Michel se dessine encore. */
const SMALLEST_RING_M = 100;
const METERS_PER_DEGREE = 111_320;
/** Dix-millièmes de degré : une dizaine de mètres. */
const SCALE = 10_000;
/** Marge autour d'un territoire réduit à son cadre, en degrés. */
const FRAME_MARGIN = 0.1;

type Outline = readonly Point[];
const keyOf = ([lon, lat]: Point): string => `${lon},${lat}`;
const firstOf = (line: Outline): Point => line[0] as Point;
const lastOf = (line: Outline): Point => line[line.length - 1] as Point;

/** Met bout à bout les lignes qui se suivent. Où trois lignes se rencontrent, elles s'arrêtent toutes. */
export function joinLines(lines: readonly Outline[], isCrossing: (point: Point) => boolean): Outline[] {
  const waiting = new Map<string, Set<number>>();
  const enter = (point: Point, rank: number) => {
    const key = keyOf(point);
    waiting.set(key, (waiting.get(key) ?? new Set()).add(rank));
  };
  lines.forEach((line, rank) => {
    enter(firstOf(line), rank);
    enter(lastOf(line), rank);
  });
  const used = new Set<number>();
  const takeNext = (point: Point): Outline | null => {
    const ranks = waiting.get(keyOf(point));
    if (isCrossing(point) || ranks === undefined || ranks.size !== 2) return null;
    const rank = [...ranks].find((one) => !used.has(one));
    if (rank === undefined) return null;
    used.add(rank);
    const line = lines[rank] as Outline;
    return keyOf(firstOf(line)) === keyOf(point) ? line : line.toReversed();
  };
  const extend = (start: Outline): Outline => {
    const joined = [...start];
    for (let next = takeNext(lastOf(joined)); next !== null; next = takeNext(lastOf(joined))) {
      joined.push(...next.slice(1));
    }
    return joined;
  };
  return lines.flatMap((line, rank) => {
    if (used.has(rank)) return [];
    used.add(rank);
    // Vers l'avant, puis vers l'arrière.
    return [extend(extend(line).toReversed()).toReversed()];
  });
}

/** Simplification de Douglas et Peucker : aucun point ôté n'est à plus de `tolerance` mètres de la ligne gardée. */
export function simplifyLine(line: Outline, tolerance = TOLERANCE_M): Outline {
  const width = Math.cos((firstOf(line)[1] * Math.PI) / 180) * METERS_PER_DEGREE;
  const flat = line.map(([lon, lat]) => [lon * width, lat * METERS_PER_DEGREE] as const);
  const kept = new Set([0, line.length - 1]);
  const waiting: [from: number, to: number][] = [[0, line.length - 1]];
  for (let range = waiting.pop(); range !== undefined; range = waiting.pop()) {
    const [from, to] = range;
    const { rank, distance } = findFarthest(flat, from, to);
    if (distance <= tolerance) continue;
    kept.add(rank);
    waiting.push([from, rank], [rank, to]);
  }
  return line.filter((_, rank) => kept.has(rank));
}

type FlatPoint = readonly [number, number];

function findFarthest(points: readonly FlatPoint[], from: number, to: number) {
  const [startX, startY] = points[from] as FlatPoint;
  const [endX, endY] = points[to] as FlatPoint;
  const [stepX, stepY] = [endX - startX, endY - startY];
  const length = stepX ** 2 + stepY ** 2;
  let farthest = { rank: from, distance: 0 };
  for (let rank = from + 1; rank < to; rank++) {
    const [x, y] = points[rank] as FlatPoint;
    const along = length === 0 ? 0 : ((x - startX) * stepX + (y - startY) * stepY) / length;
    const share = Math.max(0, Math.min(1, along));
    const distance = Math.hypot(x - startX - share * stepX, y - startY - share * stepY);
    if (distance > farthest.distance) farthest = { rank, distance };
  }
  return farthest;
}

const isRing = (line: Outline): boolean => keyOf(firstOf(line)) === keyOf(lastOf(line));

/** Plus grand côté du cadre d'une ligne, en mètres. */
function measureSpan(line: Outline): number {
  const lons = line.map(([lon]) => lon);
  const lats = line.map(([, lat]) => lat);
  const width = Math.cos((firstOf(line)[1] * Math.PI) / 180);
  const read = (values: readonly number[]) =>
    values.reduce((most, value) => Math.max(most, value), -Infinity) -
    values.reduce((least, value) => Math.min(least, value), Infinity);
  return Math.max(read(lons) * width, read(lats)) * METERS_PER_DEGREE;
}

/** Cadre d'un territoire, comme une ligne fermée. */
function frameOf(lines: readonly MapLine[]): Outline {
  const points = lines.flatMap((line) => line.points);
  const edge = (axis: 0 | 1, side: 1 | -1) =>
    side * points.reduce((most, point) => Math.max(most, side * point[axis]), -Infinity) +
    side * FRAME_MARGIN;
  const [west, east, south, north] = [edge(0, -1), edge(0, 1), edge(1, -1), edge(1, 1)];
  return [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
    [west, south],
  ];
}

/** Latitude, longitude, puis les écarts ; un point confondu avec le précédent à cette échelle s'ôte. */
function writeLine(line: Outline): number[] {
  const numbers: number[] = [];
  let [lastLat, lastLon] = [0, 0];
  line.forEach(([lon, lat], rank) => {
    const [y, x] = [Math.round(lat * SCALE), Math.round(lon * SCALE)];
    if (rank > 0 && y === lastLat && x === lastLon) return;
    numbers.push(y - lastLat, x - lastLon);
    [lastLat, lastLon] = [y, x];
  });
  return numbers;
}

/** Chaque ligne d'OpenStreetMap une fois, avec les diocèses qu'elle borne, et le cadre des territoires réduits à lui. */
function readOwners(entries: readonly DioceseEntry[], { relations }: LimitsDownload) {
  const outlines = new Map<number, OwnedLine>();
  const frames = new Map<string, Outline>();
  for (const { id, limits, isFrame } of entries) {
    const lines = limits.flatMap((relation) => relations.get(relation) ?? []);
    if (isFrame) {
      frames.set(id, frameOf(lines));
      continue;
    }
    for (const { id: line, points } of lines) {
      const known = outlines.get(line) ?? { points, owners: [] };
      toggleOwner(known.owners, id);
      outlines.set(line, known);
    }
  }
  return { outlines: [...outlines.values()], frames };
}

type Border = { readonly owners: readonly string[]; readonly lines: Outline[] };

/** Réunit les lignes qui séparent les mêmes diocèses. */
function gatherBorders(outlines: readonly OwnedLine[]): Border[] {
  const borders = new Map<string, Border>();
  for (const { points, owners } of outlines) {
    const key = owners.toSorted().join(' ');
    const border = borders.get(key) ?? { owners, lines: [] };
    border.lines.push(points);
    borders.set(key, border);
  }
  return [...borders.values()];
}

/**
 * Limites de chaque diocèse, prêtes pour l'app.
 * @throws Si une zone est dans deux diocèses, ou dans aucun, sans correction écrite.
 */
export function outlineDioceses(
  entries: readonly DioceseEntry[],
  download: LimitsDownload,
  corrections: readonly LimitCorrection[] = [],
): DioceseLimits {
  const { outlines: found, frames } = readOwners(entries, download);
  correctOwners(found, corrections);
  const unsettled = findUnsettled(found, corrections);
  if (unsettled.length > 0) {
    throw new Error(
      `Limites : zones de deux diocèses ou d'aucun, à écrire dans limit-corrections.ts :\n- ${unsettled.join('\n- ')}`,
    );
  }
  const outlines = found.filter(({ owners }) => owners.length > 0);
  // Une frontière va d'un carrefour à l'autre : là où changent les diocèses qu'elle sépare.
  const borders = gatherBorders(outlines);
  const crossings = findCrossings(borders.map((border) => border.lines));

  const tolerances = new Map(entries.map(({ id, tolerance }) => [id, tolerance]));
  const lines: number[][] = [];
  const ranks = new Map<string, number[]>(entries.map(({ id }) => [id, []]));
  const keep = (line: Outline, owners: readonly string[]) => {
    for (const owner of owners) ranks.get(owner)?.push(lines.length);
    lines.push(writeLine(line));
  };
  for (const { owners, lines: pieces } of borders) {
    for (const border of joinLines(pieces, (point) => crossings.has(keyOf(point)))) {
      if (isRing(border) && measureSpan(border) < SMALLEST_RING_M) continue;
      const tolerance = Math.min(...owners.map((owner) => tolerances.get(owner) ?? TOLERANCE_M));
      keep(simplifyLine(border, tolerance), owners);
    }
  }
  for (const [id, frame] of frames) keep(frame, [id]);
  const dioceses = entries.map(({ id }): DioceseOutline => ({ id, lines: ranks.get(id) ?? [] }));
  return { date: download.date, dioceses, lines };
}

/** Bouts où se rencontrent plusieurs frontières. */
function findCrossings(borders: readonly (readonly Outline[])[]): ReadonlySet<string> {
  const seen = new Map<string, number>();
  const crossings = new Set<string>();
  borders.forEach((lines, border) => {
    for (const end of lines.flatMap((line) => [firstOf(line), lastOf(line)]).map(keyOf)) {
      const other = seen.get(end);
      if (other !== undefined && other !== border) crossings.add(end);
      seen.set(end, border);
    }
  });
  return crossings;
}
