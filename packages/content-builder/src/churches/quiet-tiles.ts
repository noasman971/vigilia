/**
 * Églises de Confessio sans horaire, en morceaux de France : l'app n'ouvre que ceux qui entourent un lieu. Les noms et les
 * points sont à part, pour chercher un nom et compter de loin sans ouvrir les morceaux. Pur.
 */

/** Église sans horaire connu. */
export type QuietChurch = readonly [
  id: string,
  name: string,
  address: string,
  postcode: string,
  town: string,
  lat: number,
  lon: number,
  /** Rang du site de sa paroisse, dans `u`. */
  site: number,
];

type Box = readonly [south: number, west: number, north: number, east: number];

export type QuietTile = {
  /** Adresses des sites ; vide : la paroisse n'en a pas. */
  readonly u: readonly string[];
  readonly e: readonly QuietChurch[];
};

export type QuietTiles = {
  /** Même forme que les autres annuaires : le cadre de chaque morceau, puis tous les points, dans l'ordre des morceaux. */
  readonly index: { readonly b: readonly Box[]; readonly p: string };
  readonly tiles: readonly QuietTile[];
  /** « nom|commune », par morceau. */
  readonly names: readonly (readonly string[])[];
};

/** Église à ranger, et l'adresse du site de sa paroisse. */
export type PlacedChurch = {
  readonly fields: readonly [
    id: string,
    name: string,
    address: string,
    postcode: string,
    town: string,
    lat: number,
    lon: number,
  ];
  readonly url: string;
};

/** Au plus dans un morceau : environ 100 ko, lus en quelques millisecondes. */
const TILE_CHURCHES = 700;

const readLat = ({ fields }: PlacedChurch): number => fields[5];
const readLon = ({ fields }: PlacedChurch): number => fields[6];

function measureBox(churches: readonly PlacedChurch[]): Box {
  const [lats, lons] = [churches.map(readLat), churches.map(readLon)];
  return [Math.min(...lats), Math.min(...lons), Math.max(...lats), Math.max(...lons)];
}

/** Coupe en deux, dans le sens le plus long, tant qu'un morceau est trop gros. */
function split(churches: readonly PlacedChurch[]): PlacedChurch[][] {
  if (churches.length <= TILE_CHURCHES) return [[...churches]];
  const [south, west, north, east] = measureBox(churches);
  const isTall = north - south > (east - west) * Math.cos((((south + north) / 2) * Math.PI) / 180);
  const read = isTall ? readLat : readLon;
  const sorted = [...churches].sort(
    (one, other) => read(one) - read(other) || (one.fields[0] < other.fields[0] ? -1 : 1),
  );
  const middle = Math.ceil(sorted.length / 2);
  return [...split(sorted.slice(0, middle)), ...split(sorted.slice(middle))];
}

/** Points en base64, seize bits par degré de liberté : ce que lit `decodePoints` dans l'app, à 300 m près. */
function encodePoints(churches: readonly PlacedChurch[]): string {
  const bytes = Buffer.alloc(4 * churches.length);
  churches.forEach((church, rank) => {
    bytes.writeUInt16LE(Math.round(((readLat(church) + 90) / 180) * 65535), 4 * rank);
    bytes.writeUInt16LE(Math.round(((readLon(church) + 180) / 360) * 65535), 4 * rank + 2);
  });
  return bytes.toString('base64');
}

function writeTile(churches: readonly PlacedChurch[]): QuietTile {
  const sites = [...new Set(churches.map(({ url }) => url))];
  const ranks = new Map(sites.map((url, rank) => [url, rank]));
  return { u: sites, e: churches.map(({ fields, url }) => [...fields, ranks.get(url) ?? 0] as const) };
}

const writeName = ({ fields: [, name, , , town] }: PlacedChurch): string =>
  `${name.replaceAll('|', ' ')}|${town.replaceAll('|', ' ')}`;

export function splitQuietChurches(churches: readonly PlacedChurch[]): QuietTiles {
  const groups = churches.length === 0 ? [] : split(churches);
  return {
    index: { b: groups.map(measureBox), p: encodePoints(groups.flat()) },
    tiles: groups.map(writeTile),
    names: groups.map((group) => group.map(writeName)),
  };
}
