/**
 * Fond de la carte des églises : d'une tuile au schéma OpenMapTiles (https://openmaptiles.org/schema/), garde ce que l'app
 * dessine, l'allège et l'écrit en tracés SVG. Rien n'y est inventé ni renommé. Pur.
 */
import { TILE_SIDE, type Point, type Shape, type TileFeature, type VectorTile } from './vector-tile.ts';

/** Nom sur la carte : place dans la tuile, mot, importance (petit : important). */
type TileName = readonly [x: number, y: number, name: string, rank: number];

/** Une tuile de l'app (`MapTile`, `map-tiles.ts` de l'app). Un tracé absent : rien à dessiner. */
export type GroundTile = {
  /** Jardins publics et grands bois. */
  readonly v?: string;
  /** Eau. */
  readonly e?: string;
  /** Fleuves et rivières. */
  readonly f?: string;
  /** Routes, des plus grandes aux plus petites. */
  readonly r?: readonly string[];
  /** Frontières. */
  readonly b?: string;
  readonly n?: readonly TileName[];
};

/** Monde, régions, villes. */
export const GROUND_ZOOMS = [4, 8, 11] as const;
export type GroundZoom = (typeof GROUND_ZOOMS)[number];

type Recipe = {
  /** Aucun point ôté n'est à plus de cela du tracé gardé, en unités : deux points d'écran environ, au plus près. */
  readonly tolerance: number;
  /** Plus petite eau dessinée, en unités carrées. */
  readonly leastWater: number;
  /** Jardins publics et grands bois. */
  readonly hasGardens: boolean;
  readonly hasRivers: boolean;
  readonly roads: readonly (readonly string[])[];
  /** Importance ajoutée à chaque sorte de lieu ; une sorte absente ne se nomme pas. */
  readonly places: Readonly<Record<string, number>>;
  readonly mostNames: number;
};

const RECIPES: Readonly<Record<GroundZoom, Recipe>> = {
  4: {
    ...{ tolerance: 1.5, leastWater: 17, hasGardens: false, hasRivers: false, roads: [] },
    ...{ places: { country: 0, city: 20 }, mostNames: 40 },
  },
  8: {
    ...{ tolerance: 1.5, leastWater: 60, hasGardens: false, hasRivers: true },
    roads: [['motorway', 'trunk'], ['primary']],
    ...{ places: { city: 0, town: 20 }, mostNames: 15 },
  },
  11: {
    ...{ tolerance: 1, leastWater: 60, hasGardens: true, hasRivers: true },
    roads: [['motorway'], ['trunk', 'primary'], ['secondary'], ['tertiary']],
    ...{ places: { city: 0, town: 20, village: 40, suburb: 60 }, mostNames: 22 },
  },
};

/** Un tracé dépasse sa tuile d'autant : l'épaisseur d'un trait ne s'arrête pas au bord. */
const EDGE = 6;
const [LEAST, MOST] = [-EDGE, TILE_SIDE + EDGE];
/** Un trait plus court ne se verrait pas : le bout rond des autres le couvre. */
const LEAST_LINE = 2;

const keyOf = ([x, y]: Point): string => `${x} ${y}`;

type Side = { readonly axis: 0 | 1; readonly limit: number; readonly sign: 1 | -1 };
const SIDES: readonly Side[] = [
  { axis: 0, limit: LEAST, sign: 1 },
  { axis: 0, limit: MOST, sign: -1 },
  { axis: 1, limit: LEAST, sign: 1 },
  { axis: 1, limit: MOST, sign: -1 },
];

/** Où le trait passe un bord. */
function crossSide([x, y]: Point, [toX, toY]: Point, { axis, limit }: Side): Point {
  const share = axis === 0 ? (limit - x) / (toX - x) : (limit - y) / (toY - y);
  return axis === 0 ? [limit, y + share * (toY - y)] : [x + share * (toX - x), limit];
}
const isWithin = (point: Point, { axis, limit, sign }: Side): boolean => (point[axis] - limit) * sign >= 0;

/** Contour coupé à la tuile (Sutherland et Hodgman). */
function clipArea(area: Shape): Shape {
  return SIDES.reduce<Shape>(
    (points, side) =>
      points.flatMap((point, rank) => {
        const before = points.at(rank - 1) ?? point;
        const isIn = isWithin(point, side);
        const crossing = isWithin(before, side) === isIn ? [] : [crossSide(before, point, side)];
        return isIn ? [...crossing, point] : crossing;
      }),
    area,
  );
}

/** Trait coupé à la tuile : il peut en sortir et y revenir. */
function clipLine(line: Shape): Shape[] {
  return SIDES.reduce<Shape[]>(
    (lines, side) =>
      lines.flatMap((points) => {
        const kept: Point[][] = [];
        points.forEach((point, rank) => {
          const before = points[rank - 1];
          const isIn = isWithin(point, side);
          const wasIn = before !== undefined && isWithin(before, side);
          if (before !== undefined && wasIn !== isIn) {
            const crossing = crossSide(before, point, side);
            if (wasIn) kept.at(-1)?.push(crossing);
            else kept.push([crossing]);
          } else if (isIn && !wasIn) kept.push([]);
          if (isIn) kept.at(-1)?.push(point);
        });
        return kept;
      }),
    [line],
  );
}

/** Distance d'un point à un segment. */
function measureGap([x, y]: Point, [startX, startY]: Point, [endX, endY]: Point): number {
  const [stepX, stepY] = [endX - startX, endY - startY];
  const length = stepX ** 2 + stepY ** 2;
  const along = length === 0 ? 0 : ((x - startX) * stepX + (y - startY) * stepY) / length;
  const share = Math.max(0, Math.min(1, along));
  return Math.hypot(x - startX - share * stepX, y - startY - share * stepY);
}

/** Simplification de Douglas et Peucker. */
function simplify(line: Shape, tolerance: number): Shape {
  const kept = new Set([0, line.length - 1]);
  const waiting: [from: number, to: number][] = [[0, line.length - 1]];
  for (let range = waiting.pop(); range !== undefined; range = waiting.pop()) {
    const [from, to] = range;
    const [start, end] = [line[from], line[to]];
    if (start === undefined || end === undefined) continue;
    let farthest = { rank: from, gap: tolerance };
    for (let rank = from + 1; rank < to; rank++) {
      const gap = measureGap(line[rank] ?? start, start, end);
      if (gap > farthest.gap) farthest = { rank, gap };
    }
    if (farthest.rank === from) continue;
    kept.add(farthest.rank);
    waiting.push([from, farthest.rank], [farthest.rank, to]);
  }
  return line.filter((_, rank) => kept.has(rank));
}

/** Contour simplifié entre son premier point et le plus éloigné : une boucle n'a pas de bouts. */
function simplifyArea(area: Shape, tolerance: number): Shape {
  const [first] = area;
  if (first === undefined) return area;
  const gaps = area.map(([x, y]) => Math.hypot(x - first[0], y - first[1]));
  const middle = gaps.indexOf(Math.max(...gaps));
  const back = simplify([...area.slice(middle), first], tolerance);
  return [...simplify(area.slice(0, middle + 1), tolerance), ...back.slice(1, -1)];
}

const measureLine = (line: Shape): number =>
  line.reduce((sum, [x, y], rank) => {
    const [lastX, lastY] = line[rank - 1] ?? [x, y];
    return sum + Math.hypot(x - lastX, y - lastY);
  }, 0);

const measureArea = (area: Shape): number =>
  Math.abs(
    area.reduce((sum, [x, y], rank) => {
      const [nextX, nextY] = area[(rank + 1) % area.length] ?? [x, y];
      return sum + x * nextY - nextX * y;
    }, 0),
  ) / 2;

/** Réunit les bouts qui se suivent ; à un carrefour, où trois bouts ou plus se touchent, chacun garde le sien. */
function joinLines(lines: readonly Shape[]): Shape[] {
  const ends = new Map<string, number[]>();
  const tie = (point: Point | undefined, line: number) => {
    if (point === undefined) return;
    ends.set(keyOf(point), [...(ends.get(keyOf(point)) ?? []), line]);
  };
  lines.forEach((line, rank) => {
    tie(line[0], rank);
    tie(line.at(-1), rank);
  });
  const isUsed = new Set<number>();
  /** Trait qui suit le bout d'un autre, tourné pour partir de là. */
  const follow = (end: Point | undefined): Shape | null => {
    const tied = end === undefined ? [] : (ends.get(keyOf(end)) ?? []);
    const next = tied.length === 2 ? tied.find((rank) => !isUsed.has(rank)) : undefined;
    const line = next === undefined ? undefined : lines[next];
    if (end === undefined || next === undefined || line?.[0] === undefined) return null;
    isUsed.add(next);
    return keyOf(line[0]) === keyOf(end) ? line : [...line].reverse();
  };
  return lines.flatMap((line, rank) => {
    if (isUsed.has(rank)) return [];
    isUsed.add(rank);
    let whole: Shape = line;
    for (let next = follow(whole.at(-1)); next !== null; next = follow(whole.at(-1)))
      whole = [...whole, ...next.slice(1)];
    for (let next = follow(whole[0]); next !== null; next = follow(whole[0]))
      whole = [...[...next].reverse(), ...whole.slice(1)];
    return [whole];
  });
}

/** Des nombres à la suite ; un signe « - » les sépare déjà. */
const writeNumbers = (numbers: readonly number[]): string => numbers.join(' ').replaceAll(' -', '-');

/** « M » puis des pas : un tracé court. Vide si tout tombe sur un seul point. */
function writePath(shape: Shape, isClosed: boolean): string {
  const steps: number[] = [];
  let last: Point | null = null;
  let start = '';
  for (const [x, y] of shape) {
    // « + 0 » : jamais « -0 ».
    const point: Point = [Math.round(x) + 0, Math.round(y) + 0];
    if (last === null) start = `M${writeNumbers(point)}`;
    else if (keyOf(point) !== keyOf(last)) steps.push(point[0] - last[0], point[1] - last[1]);
    else continue;
    last = point;
  }
  if (steps.length < (isClosed ? 4 : 2)) return '';
  return `${start}l${writeNumbers(steps)}${isClosed ? 'z' : ''}`;
}

type Wanted = (tags: TileFeature['tags']) => boolean;

type Fineness = { readonly tolerance: number; readonly least: number };

function drawAreas(
  features: readonly TileFeature[],
  isWanted: Wanted,
  { tolerance, least }: Fineness,
): string {
  const paths = features
    .filter(({ kind, tags }) => kind === 'polygon' && isWanted(tags))
    .flatMap(({ parts }) => parts)
    .filter((area) => measureArea(area) >= least)
    .map((area) => writePath(simplifyArea(clipArea(area), tolerance), true));
  // La source répète parfois une forme.
  return [...new Set(paths)].join('');
}

function drawLines(features: readonly TileFeature[], isWanted: Wanted, tolerance: number): string {
  const lines = features
    .filter(({ kind, tags }) => kind === 'line' && isWanted(tags))
    .flatMap(({ parts }) => parts);
  return joinLines(lines)
    .flatMap(clipLine)
    .filter((line) => measureLine(line) >= LEAST_LINE)
    .map((line) => writePath(simplify(line, tolerance), false))
    .join('');
}

const readWord = (value: string | number | undefined): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value : undefined;

function listNames(features: readonly TileFeature[], { places, mostNames }: Recipe): TileName[] {
  return features
    .flatMap(({ parts, tags }): TileName[] => {
      const [x, y] = parts[0]?.[0] ?? [-1, -1];
      const base = places[String(tags.class)];
      const name = readWord(tags['name:fr']) ?? readWord(tags['name:latin']) ?? readWord(tags.name);
      // Un nom près d'un bord est dans les deux tuiles : il ne se garde que dans la sienne.
      const isHere = x >= 0 && y >= 0 && x < TILE_SIDE && y < TILE_SIDE;
      if (base === undefined || name === undefined || !isHere) return [];
      return [[Math.floor(x), Math.floor(y), name, base + Number(tags.rank ?? 19)]];
    })
    .sort((one, other) => one[3] - other[3])
    .slice(0, mostNames);
}

/** Le vert où l'on marche. Les bois ont mille recoins : dessinés comme les jardins, ils pèseraient plus que les rues. */
const drawGardens = (landcover: readonly TileFeature[]): string =>
  drawAreas(landcover, (tags) => tags.class === 'wood', { tolerance: 4, least: 10_000 }) +
  drawAreas(landcover, (tags) => tags.subclass === 'park', { tolerance: 1, least: 1000 });

/** Dessine une tuile ; `null` si elle n'a rien à montrer. */
export function drawGroundTile(zoom: GroundZoom, layers: VectorTile): GroundTile | null {
  const recipe = RECIPES[zoom];
  const { tolerance, leastWater, hasGardens, hasRivers } = recipe;
  const read = (name: string) => layers.get(name) ?? [];
  const roads = recipe.roads.map((classes) =>
    drawLines(
      read('transportation'),
      (tags) => classes.includes(String(tags.class)) && Number(tags.ramp ?? 0) === 0,
      tolerance,
    ),
  );
  while (roads.at(-1) === '') roads.pop();
  const gardens = hasGardens ? drawGardens(read('landcover')) : '';
  const water = drawAreas(read('water'), () => true, { tolerance, least: leastWater });
  const rivers = hasRivers ? drawLines(read('waterway'), (tags) => tags.class === 'river', tolerance) : '';
  const borders = drawLines(
    read('boundary'),
    (tags) => Number(tags.admin_level) === 2 && Number(tags.maritime ?? 0) === 0,
    tolerance,
  );
  const names = listNames(read('place'), recipe);
  const tile: GroundTile = {
    ...(gardens === '' ? {} : { v: gardens }),
    ...(water === '' ? {} : { e: water }),
    ...(rivers === '' ? {} : { f: rivers }),
    ...(roads.length === 0 ? {} : { r: roads }),
    ...(borders === '' ? {} : { b: borders }),
    ...(names.length === 0 ? {} : { n: names }),
  };
  return Object.keys(tile).length === 0 ? null : tile;
}
