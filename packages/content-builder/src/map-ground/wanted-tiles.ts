/** Choix des tuiles du fond : le monde de loin, puis ce qui entoure les églises. Pur. */
import type { GroundZoom } from './ground-recipe.ts';
import type { TileAddress } from './planet-archive.ts';

export type ChurchPlace = {
  readonly lat: number;
  readonly lon: number;
  /** Deux lettres : « FR ». */
  readonly country: string;
  /** Son relevé n'en donne aucun horaire. */
  readonly isQuiet?: true;
};

export type WantedTile = TileAddress & {
  readonly zoom: GroundZoom;
  /** Fichier où elle se range : celui d'un pays (« fr »), ou celui du monde. */
  readonly file: string;
};

export const WORLD_FILE = 'monde';
const WORLD_ZOOM = 4;
/**
 * Églises qu'il faut dans une tuile. Le plan des rues pèse lourd : il se prend là où il y a trois églises à comparer, sans
 * compter celles qui n'ont pas d'horaire. Ailleurs, le niveau des régions s'agrandit.
 */
const LEAST_CHURCHES = { 8: 1, 11: 3 } as const;
/** Une tuile vide se prend si deux des quatre qui la touchent sont prises. */
const LEAST_NEIGHBOURS = 2;

export function findTile({ lat, lon }: Pick<ChurchPlace, 'lat' | 'lon'>, zoom: GroundZoom): TileAddress {
  const side = 2 ** zoom;
  const radians = (lat * Math.PI) / 180;
  const height = (1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2;
  const clamp = (value: number) => Math.min(side - 1, Math.max(0, Math.floor(value * side)));
  return { zoom, column: clamp((lon + 180) / 360), row: clamp(height) };
}

type Counts = Map<string, number>;
const add = (counts: Counts, key: string, more: number): Counts =>
  counts.set(key, (counts.get(key) ?? 0) + more);
const sum = (counts: Counts): number => [...counts.values()].reduce((total, count) => total + count, 0);
/** Pays qui a le plus d'églises ; à égalité, l'ordre des lettres. */
const findFirst = (counts: Counts): string =>
  [...counts].sort(([one, many], [other, more]) => more - many || (one < other ? -1 : 1))[0]?.[0] ?? '';

/** Églises sans doublon : deux relevés placent la même à une centaine de mètres près. */
function dropTwins(places: readonly ChurchPlace[]): ChurchPlace[] {
  const near = new Map(places.map((place) => [`${place.lat.toFixed(3)} ${place.lon.toFixed(3)}`, place]));
  return [...near.values()];
}

function chooseLevel(places: readonly ChurchPlace[], zoom: 8 | 11): WantedTile[] {
  const write = (column: number, row: number) => `${column} ${row}`;
  const counted = new Map<string, Counts>();
  for (const place of places) {
    const { column, row } = findTile(place, zoom);
    const key = write(column, row);
    counted.set(key, add(counted.get(key) ?? new Map<string, number>(), place.country, 1));
  }
  const taken = new Map([...counted].filter(([, countries]) => sum(countries) >= LEAST_CHURCHES[zoom]));
  const gaps = new Map<string, { readonly neighbours: number; readonly countries: Counts }>();
  for (const [key, countries] of taken) {
    const [column = 0, row = 0] = key.split(' ').map(Number);
    for (const [right, down] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ] as const) {
      // prettier-ignore
      const side = 2 ** zoom;
      if (row + down < 0 || row + down >= side) continue;
      const beside = write((column + right + side) % side, row + down);
      if (taken.has(beside)) continue;
      const gap = gaps.get(beside) ?? { neighbours: 0, countries: new Map<string, number>() };
      for (const [country, count] of countries) add(gap.countries, country, count);
      gaps.set(beside, { ...gap, neighbours: gap.neighbours + 1 });
    }
  }
  for (const [key, { neighbours, countries }] of gaps)
    if (neighbours >= LEAST_NEIGHBOURS) taken.set(key, countries);
  return [...taken]
    .map(([key, countries]) => {
      const [column = 0, row = 0] = key.split(' ').map(Number);
      return { zoom, column, row, file: findFirst(countries).toLowerCase() };
    })
    .sort((one, other) => one.column - other.column || one.row - other.row);
}

/**
 * Tuiles à prendre, chacune dans un seul fichier.
 * @param countries Pays voulus (« fr ») ; sans eux, tous. Un pays demandé a toutes ses tuiles, frontières comprises.
 */
export function chooseTiles(places: readonly ChurchPlace[], countries?: readonly string[]): WantedTile[] {
  const side = 2 ** WORLD_ZOOM;
  const world = Array.from({ length: side * side }, (_, rank): WantedTile => {
    const [column, row] = [Math.floor(rank / side), rank % side];
    return { zoom: WORLD_ZOOM, column, row, file: WORLD_FILE };
  });
  const own = places.filter(
    ({ country }) => countries === undefined || countries.includes(country.toLowerCase()),
  );
  const withTimes = own.filter(({ isQuiet }) => isQuiet !== true);
  return [...world, ...chooseLevel(dropTwins(own), 8), ...chooseLevel(dropTwins(withTimes), 11)];
}
