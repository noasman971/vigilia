/**
 * Églises de la bibliothèque : quatre relevés, lus par morceaux du monde. Une église présente dans deux d'entre eux ne se
 * montre qu'une fois ; l'autre relevé reste ouvert depuis sa fiche.
 */
import type { Library } from '../library/library-types.ts';
import { decodePoints, foldName, measureDistance, type Point } from './church-geometry.ts';
import type {
  Church,
  ChurchIndex,
  ChurchSource,
  ChurchTile,
  ConfessioDocument,
  HandDocument,
} from './church-types.ts';

type TiledSource = 'l' | 'e' | 'i';
const TILED: readonly TiledSource[] = ['l', 'e', 'i'];
const RANKS: Readonly<Record<ChurchSource, number>> = { m: 0, c: 1, l: 2, e: 3, i: 4 };
/** Au plus loin où l'on charge les églises une par une, en km. */
export const FAR = 250;
/** Deux fiches d'une même église : à moins de 90 m, ou de 500 m avec un mot du nom en commun. */
const SAME = { near: 0.09, named: 0.5, wordLength: 4 } as const;
const CELL = 100;
const COMMON_WORDS = new Set(
  (
    'saint sainte saints santa santo sant sankt heilige church catholic parish eglise igreja iglesia chiesa parroquia ' +
    'paroquia capilla capela chapelle chapel cathedral cathedrale catedral basilique basilica notre dame nuestra senora ' +
    'nossa lady'
  ).split(' '),
);

const listOwnWords = (name: string): string[] =>
  foldName(name)
    .split(/[^a-z0-9]+/u)
    .filter((word) => word.length >= SAME.wordLength && !COMMON_WORDS.has(word));

export type ChurchDirectory = {
  /** Jour du relevé de Confessio ; vide sans lui. */
  readonly releaseDate: string;
  readonly hand: HandDocument;
  /** Tous les points du monde, pour les compter de loin. */
  readonly points: readonly Float64Array[];
  /** Charge ce qui entoure un lieu, et rend les églises connues, sans doublon. */
  loadAround(place: Point, radius: number): readonly Church[];
  /** Une église, par son identifiant ; son morceau se charge s'il le faut. */
  find(id: string): Church | null;
  /** Ses fiches dans les autres relevés. */
  findOthers(id: string): readonly Church[];
  /** Églises qu'on cherche par leur nom, déjà chargées ou non. */
  listNames(): readonly ChurchName[];
};

export type ChurchName = Point & { readonly id: string; readonly name: string; readonly town: string };

function readHandChurches({ churches }: HandDocument): Church[] {
  return churches.map(({ id, n, a, lat, lon, url, h, rit, note }) => ({
    ...{ id: `m-${id}`, source: 'm', name: n, address: a, town: 'Montréal', lat, lon, url, note, week: h },
    ...{ timeZone: 'America/Toronto', isTraditional: rit === 1 },
  }));
}

/** Les Antilles sont dans le même relevé que la France. */
const ANTILLES_LONGITUDE = -50;

const readConfessio = ({ e: churches, x: sentences }: ConfessioDocument): Church[] =>
  churches.map(([name, address, postcode, town, lat, lon, url, id, own, dates]) => ({
    ...{ id, source: 'c', name, address, postcode, town, lat, lon, url, dates, isTraditional: false },
    timeZone: lon < ANTILLES_LONGITUDE ? 'America/Martinique' : 'Europe/Paris',
    sentences: own.map((index) => sentences[index] ?? '').filter((sentence) => sentence !== ''),
  }));

const readTile = (source: TiledSource, key: string, { z: zones, e: churches }: ChurchTile): Church[] =>
  churches.map((entry, index): Church => {
    const [name, address, town, region, country, lat, lon, zone, page, verified, rite, url, rules, words] =
      entry;
    return {
      ...{ id: `${key}-${index}`, source, name, address, town, region, country, lat, lon, page, verified },
      ...{ timeZone: zones[zone] ?? 'UTC', isTraditional: rite === 1, url, rules },
      ...(words === undefined || words === '' ? {} : { indication: words }),
    };
  });

/** Église déjà rangée qui est la même que celle-ci, dans un autre relevé. */
function findSame(church: Church, cells: ReadonlyMap<string, readonly Church[]>): Church | null {
  const [row, column] = [Math.round(church.lat * CELL), Math.round(church.lon * CELL)];
  const words = listOwnWords(church.name);
  for (const [down, right] of NEIGHBOURS) {
    for (const other of cells.get(`${row + down},${column + right}`) ?? []) {
      if (other.source === church.source) continue;
      const distance = measureDistance(church, other);
      const sharesName = () => listOwnWords(other.name).some((word) => words.includes(word));
      if (distance < SAME.near || (distance < SAME.named && sharesName())) return other;
    }
  }
  return null;
}
const NEIGHBOURS = [-1, 0, 1].flatMap((down) => [-1, 0, 1].map((right) => [down, right] as const));

/** Range les églises : une seule par lieu, et ses autres fiches à part. */
function sortOut(all: readonly Church[]) {
  const cells = new Map<string, Church[]>();
  const shown: Church[] = [];
  const twins = new Map<string, Set<string>>();
  for (const church of [...all].sort((one, other) => RANKS[one.source] - RANKS[other.source])) {
    const same = findSame(church, cells);
    if (same !== null) {
      for (const [one, other] of [[same, church] as const, [church, same] as const])
        twins.set(one.id, (twins.get(one.id) ?? new Set()).add(other.id));
      continue;
    }
    shown.push(church);
    const cell = `${Math.round(church.lat * CELL)},${Math.round(church.lon * CELL)}`;
    cells.set(cell, [...(cells.get(cell) ?? []), church]);
  }
  return { shown, twins };
}

const KILOMETRES_PER_DEGREE = 111;

const NO_HAND: HandDocument = { churches: [], places: [], countries: {}, towns: [], frenchNames: {} };
const NO_CONFESSIO: ConfessioDocument = { le: '', x: [], e: [] };

/** Chaque source peut manquer : les autres restent. */
function openDirectory(library: Library): ChurchDirectory | null {
  const read = <T>(name: string) => library.readDocument(`churches/${name}`) as T | null;
  const ownHand = read<HandDocument>('hand');
  const ownConfessio = read<ConfessioDocument>('confessio');
  const index = read<ChurchIndex>('index') ?? {};
  const isWhole = ownHand !== null && ownConfessio !== null && TILED.every((source) => index[source]);
  if (ownHand === null && ownConfessio === null && !TILED.some((source) => index[source])) return null;
  const hand = ownHand ?? NO_HAND;
  const confessio = ownConfessio ?? NO_CONFESSIO;

  const all = [...readHandChurches(hand), ...readConfessio(confessio)];
  const known = new Map(all.map((church) => [church.id, church]));
  const loaded = new Set<string>();
  let sorted = sortOut(all);
  const tiled = Object.fromEntries(
    TILED.map((source) => [source, decodePoints(index[source]?.p ?? '')]),
  ) as Record<TiledSource, Float64Array>;
  const load = (keys: readonly string[]) => {
    const missing = keys.filter((key) => !loaded.has(key));
    if (missing.length === 0) return;
    for (const key of missing) {
      loaded.add(key);
      const tile = read<ChurchTile>(key);
      if (tile === null) continue;
      for (const church of readTile(key.charAt(0) as TiledSource, key, tile)) {
        all.push(church);
        known.set(church.id, church);
      }
    }
    sorted = sortOut(all);
  };
  const listTilesAround = ({ lat, lon }: Point, radius: number): string[] => {
    const high = radius / KILOMETRES_PER_DEGREE;
    const wide = high / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
    return TILED.flatMap((source) =>
      (index[source]?.b ?? []).flatMap(([south, west, north, east], place) => {
        const isOut = north < lat - high || south > lat + high || east < lon - wide || west > lon + wide;
        return isOut ? [] : [`${source}${place}`];
      }),
    );
  };
  // Une église de `l` ou de `e` déjà donnée par un autre relevé ne se compte pas deux fois. La liste vaut pour tous les
  // relevés ensemble : si l'un manque, elle ôterait des églises que plus rien ne donne.
  const countOnce = (source: 'l' | 'e'): Float64Array => {
    const points = tiled[source].slice();
    for (const place of (isWhole ? index.d?.[source] : null) ?? []) points[2 * place] = NaN;
    return points;
  };
  let names: readonly ChurchName[] | null = null;
  return {
    releaseDate: confessio.le,
    hand,
    points: [Float64Array.from(all.flatMap(({ lat, lon }) => [lat, lon])), countOnce('l'), countOnce('e')],
    loadAround: (place, radius) => {
      load(listTilesAround(place, Math.min(FAR, radius)));
      return sorted.shown;
    },
    find: (id) => {
      const tile = /^([lei]\d+)-\d+$/u.exec(id)?.[1];
      if (tile !== undefined) load([tile]);
      return known.get(id) ?? null;
    },
    findOthers: (id) => [...(sorted.twins.get(id) ?? [])].flatMap((other) => known.get(other) ?? []),
    listNames: () => (names ??= listEveryName(all, read, tiled)),
  };
}

/** Noms de toutes les églises : ceux des relevés entiers, puis les listes des annuaires. */
function listEveryName(
  all: readonly Church[],
  read: <T>(name: string) => T | null,
  tiled: Readonly<Record<TiledSource, Float64Array>>,
): ChurchName[] {
  const whole = all
    .filter(({ source }) => source === 'm' || source === 'c')
    .map(({ id, name, town, lat, lon }) => ({ id, name, town, lat, lon }));
  const listed = TILED.flatMap((source) => {
    let rank = 0;
    return (read<readonly (readonly string[])[]>(`${source}-names`) ?? []).flatMap((names, tile) =>
      names.map((entry, place): ChurchName => {
        const [name = '', town = ''] = entry.split('|');
        const at = 2 * rank++;
        const [lat = 0, lon = 0] = tiled[source].subarray(at, at + 2);
        return { id: `${source}${tile}-${place}`, name, town, lat, lon };
      }),
    );
  });
  return [...whole, ...listed];
}

const directories = new WeakMap<Library, ChurchDirectory | null>();

/** Annuaire de la bibliothèque ouverte ; `null` si elle n'a pas d'églises. Lu une fois. */
export function readChurchDirectory(library: Library | null): ChurchDirectory | null {
  if (library === null) return null;
  const known = directories.get(library);
  if (known !== undefined) return known;
  const directory = openDirectory(library);
  directories.set(library, directory);
  return directory;
}
