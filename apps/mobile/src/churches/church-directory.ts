/**
 * Églises de la bibliothèque : cinq relevés, les plus gros lus par morceaux du monde. Une église présente dans deux d'entre eux
 * ne se montre qu'une fois ; l'autre relevé reste ouvert depuis sa fiche.
 */
import type { Library } from '../library/library-types.ts';
import { decodePoints, type Point } from './church-geometry.ts';
import { createNameSearch, type FoundName, type NameList } from './church-names.ts';
import { createChurchShelf } from './church-twins.ts';
import type {
  Box,
  Church,
  ChurchIndex,
  ChurchTile,
  ConfessioDocument,
  HandDocument,
  QuietTile,
  TileIndex,
  TraditionalDocument,
} from './church-types.ts';
import { addCommunities, COMMUNITY_NAMES } from './communities.ts';
import { createTimesReader, type ChurchTimes, type ConfessioUpdate } from './confessio-update.ts';
import { describeExclusion, isNamedExcluded } from './excluded-places.ts';

/** Annuaires du monde. */
const WORLD = ['l', 'e', 'i'] as const;
/** Relevés lus par morceaux ; `c` : les églises de Confessio sans horaire. */
const TILED = [...WORLD, 'c'] as const;
type TiledSource = (typeof TILED)[number];
/** Au plus loin où l'on charge les églises une par une, en km. */
export const FAR = 250;

export type ChurchDirectory = {
  /** Jour du relevé de Confessio, d'où ses dates se comptent ; vide sans lui. */
  readonly releaseDate: string;
  /** Jour de ses horaires : celui de la dernière mise à jour, sinon celui du relevé. */
  readonly timesDate: string;
  readonly hand: HandDocument;
  /** Points des églises dont un relevé donne une heure ou une indication. */
  readonly timedPoints: readonly Float64Array[];
  /** Tous les points du monde, pour les compter de loin. */
  readonly points: readonly Float64Array[];
  /** Églises dont le point est à moins de tant de kilomètres au nord, au sud, à l'est ou à l'ouest, sans doublon. */
  loadAround(place: Point, radius: number): readonly Church[];
  /** Toutes les églises connues pour la messe traditionnelle, où qu'elles soient. */
  listTraditional(): readonly Church[];
  /** Une église, par son identifiant ; son morceau se charge s'il le faut. */
  find(id: string): Church | null;
  /** Ses fiches dans les autres relevés. */
  findOthers(id: string): readonly Church[];
  /**
   * Églises dont le nom et la commune ont tous ces mots, déjà chargées ou non, les plus proches d'abord.
   * @param words Mots repliés (`foldWords`).
   * @param near `null` : aucun lieu choisi, donc aucun ordre.
   */
  searchNames(words: readonly string[], near: Point | null, limit: number): readonly FoundName[];
  /** Lit les noms avant la première recherche, un morceau à la fois. */
  prepareNames(): Iterator<unknown, unknown>;
};

function readHandChurches({ churches }: HandDocument): Church[] {
  return churches.map(({ id, n, a, lat, lon, url, h, rit, note }) => ({
    ...{ id: `m-${id}`, source: 'm', name: n, address: a, town: 'Montréal', lat, lon, url, note, week: h },
    ...{ timeZone: 'America/Toronto', isTraditional: rit === 1 },
  }));
}

/** Les Antilles sont dans le même relevé que la France. */
const ANTILLES_LONGITUDE = -50;
const findFrenchZone = (lon: number): string =>
  lon < ANTILLES_LONGITUDE ? 'America/Martinique' : 'Europe/Paris';

type ReadTimes = (id: string) => ChurchTimes;

const readConfessio = ({ e: churches }: ConfessioDocument, readTimes: ReadTimes): Church[] =>
  churches.map(([name, address, postcode, town, lat, lon, url, id]) => ({
    ...{ id, source: 'c', page: id, name, address, postcode, town, lat, lon, url, isTraditional: false },
    ...{ timeZone: findFrenchZone(lon), ...readTimes(id) },
  }));

const readQuietTile = (key: string, { u: sites, e: churches }: QuietTile, readTimes: ReadTimes): Church[] =>
  churches.map(([page, name, address, postcode, town, lat, lon, site], index) => ({
    ...{ id: `${key}-${index}`, source: 'c', page, name, address, postcode, town, lat, lon },
    ...{ url: sites[site] ?? '', isTraditional: false, timeZone: findFrenchZone(lon), ...readTimes(page) },
  }));

/** Une heure n'y est jamais comparée : les offices annoncés y sont des phrases. */
const NO_ZONE = 'UTC';

const readTraditional = ({ e: churches, x: sentences }: TraditionalDocument): Church[] =>
  churches.map(([name, address, postcode, town, country, lat, lon, url, id, community, own]) => ({
    ...{ id: id.replace('/', '-'), source: 'o', name, address, postcode, town, country, lat, lon, url },
    ...{ timeZone: NO_ZONE, isTraditional: true, page: id },
    ...(community === '' ? {} : { community }),
    sentences: own.map((index) => sentences[index] ?? '').filter((sentence) => sentence !== ''),
  }));

const readTile = (
  source: (typeof WORLD)[number],
  key: string,
  { z: zones, e: churches }: ChurchTile,
): Church[] =>
  churches.map((entry, index): Church => {
    const [name, address, town, region, country, lat, lon, zone, page, verified, rite, url, rules, words] =
      entry;
    return {
      ...{ id: `${key}-${index}`, source, name, address, town, region, country, lat, lon, page, verified },
      ...{ timeZone: zones[zone] ?? 'UTC', isTraditional: rite === 1, url, rules },
      ...(words === undefined || words === '' ? {} : { indication: words }),
    };
  });

const KILOMETRES_PER_DEGREE = 111;

function describeBox({ lat, lon }: Point, radius: number): Box {
  const high = radius / KILOMETRES_PER_DEGREE;
  const wide = high / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  return [lat - high, lon - wide, lat + high, lon + wide];
}

const isTouching = (one: Box, other: Box): boolean =>
  one[0] <= other[2] && one[2] >= other[0] && one[1] <= other[3] && one[3] >= other[1];

const NO_HAND: HandDocument = { churches: [], places: [], countries: {}, towns: [], frenchNames: {} };
const NO_CONFESSIO: ConfessioDocument = { le: '', x: [], e: [] };
const NO_TRADITIONAL: TraditionalDocument = { le: '', x: [], e: [] };

/**
 * Un relevé d'avant le 28 décembre 2026 a encore des lieux que l'app ne liste pas. Ceux de la FSSPX et de ses amis s'écartent,
 * et leur place avec eux ; ceux dont la communauté n'est pas nommée s'ôtent : rien ne dit à qui ils sont.
 */
function dropUnlisted(places: TraditionalDocument): TraditionalDocument {
  const isListed = ([, , , , , , , , , community]: TraditionalDocument['e'][number]) =>
    community in COMMUNITY_NAMES;
  const excluded = places.e.filter((entry) => entry[9] !== '' && !isListed(entry));
  const points = excluded.map((entry) => [entry[5], entry[6]] as const);
  return { ...places, e: places.e.filter(isListed), f: [...(places.f ?? []), ...points] };
}

const listPoints = (churches: readonly Church[]): Float64Array =>
  Float64Array.from(churches.flatMap(({ lat, lon }) => [lat, lon]));

type ReadDocument = <T>(name: string) => T | null;
const openDocuments =
  (library: Library): ReadDocument =>
  <T>(name: string) =>
    library.readDocument(`churches/${name}`) as T | null;

type Tiles = Readonly<Record<TiledSource, TileIndex | undefined>>;
const readTiles = (read: ReadDocument, { l, e, i }: ChurchIndex): Tiles => ({
  ...{ l, e, i },
  c: read<TileIndex>('c-index') ?? undefined,
});

/** Vrai si cette bibliothèque a des églises. Ne les ouvre pas : de quoi montrer un lien. */
export function hasChurches(library: Library | null): boolean {
  if (library === null) return false;
  const read = openDocuments(library);
  if (['hand', 'confessio', 'openstreetmap'].some((name) => read(name) !== null)) return true;
  const tiles = readTiles(read, read<ChurchIndex>('index') ?? {});
  return TILED.some((source) => tiles[source]);
}

/** Chaque source peut manquer : les autres restent. */
function openDirectory(library: Library, update: ConfessioUpdate | null): ChurchDirectory | null {
  if (!hasChurches(library)) return null;
  const read = openDocuments(library);
  const ownHand = read<HandDocument>('hand');
  const ownConfessio = read<ConfessioDocument>('confessio');
  const ownTraditional = read<TraditionalDocument>('openstreetmap');
  const index = read<ChurchIndex>('index') ?? {};
  const tiles = readTiles(read, index);
  const isWhole = ownHand !== null && ownConfessio !== null && WORLD.every((source) => tiles[source]);
  const hand = ownHand ?? NO_HAND;
  const confessio = ownConfessio ?? NO_CONFESSIO;
  const readTimes = createTimesReader(confessio, update);

  const places = dropUnlisted(ownTraditional ?? NO_TRADITIONAL);
  const excluded = describeExclusion(places.f ?? []);
  const admit = (churches: readonly Church[]): readonly Church[] => addCommunities(excluded.admit(churches));

  const shelf = createChurchShelf();
  const timed = admit([...readHandChurches(hand), ...readConfessio(confessio, readTimes)]);
  const whole = [...timed, ...admit(readTraditional(places))];
  whole.forEach(shelf.add);
  const readChurches = (key: string): Church[] => {
    const source = key.charAt(0) as TiledSource;
    if (source !== 'c') {
      const tile = read<ChurchTile>(key);
      return tile === null ? [] : readTile(source, key, tile);
    }
    const tile = read<QuietTile>(key);
    return tile === null ? [] : readQuietTile(key, tile, readTimes);
  };
  const loaded = new Set<string>();
  const load = (keys: readonly string[]) => {
    for (const key of keys) {
      if (loaded.has(key)) continue;
      loaded.add(key);
      admit(readChurches(key)).forEach(shelf.add);
    }
  };
  const points = Object.fromEntries(
    TILED.map((source) => [source, once(() => decodePoints(tiles[source]?.p ?? ''))]),
  ) as ReadPoints;
  // Une église de `l` ou de `e` déjà donnée par un autre relevé ne se compte pas deux fois. La liste vaut pour tous les
  // relevés ensemble : si l'un manque, elle ôterait des églises que plus rien ne donne.
  const countOnce = (source: 'l' | 'e'): Float64Array => {
    const own = points[source]().slice();
    for (const place of (isWhole ? index.d?.[source] : null) ?? []) own[2 * place] = NaN;
    return own;
  };
  const readTimedPoints = once(() => [listPoints(timed), countOnce('l'), countOnce('e')]);
  const readAllPoints = once(() => [...readTimedPoints(), points.c()]);
  const names = createNameSearch(() => listNames(whole, read, points));
  const find = (id: string): Church | null => {
    const tile = /^([leic]\d+)-\d+$/u.exec(id)?.[1];
    if (tile !== undefined) load([tile]);
    return shelf.find(id);
  };
  return {
    releaseDate: confessio.le,
    timesDate: update?.day || confessio.le,
    ...{ hand, find },
    get timedPoints() {
      return readTimedPoints();
    },
    get points() {
      return readAllPoints();
    },
    loadAround: (place, radius) => {
      const box = describeBox(place, radius);
      load(
        TILED.flatMap((source) =>
          (tiles[source]?.b ?? []).flatMap((own, rank) => (isTouching(own, box) ? [`${source}${rank}`] : [])),
        ),
      );
      return shelf.listWithin(box);
    },
    listTraditional: () => {
      // LocalMass est le seul relevé par morceaux à dire où est cette messe : il tient en quelques morceaux.
      load((tiles.l?.b ?? []).map((_box, rank) => `l${rank}`));
      return shelf.listTraditional();
    },
    findOthers: shelf.findOthers,
    // Près d'un lieu écarté, un point ne suffit pas à trancher : l'église s'ouvre avant d'être nommée.
    searchNames: (words, near, limit) =>
      names.find(words, near, limit, ({ id, name, ...point }) =>
        isNamedExcluded({ name, url: '' }) ? false : !excluded.isNear(point) || find(id) !== null,
      ),
    prepareNames: names.prepare,
  };
}

/** Noms des relevés lus en entier. */
const listOwnNames = (churches: readonly Church[]): NameList => ({
  lines: churches.map(({ name, town }) => `${name}|${town}`),
  points: listPoints(churches),
  writeId: (rank) => churches[rank]?.id ?? '',
});

/** Points de chaque relevé lu par morceaux : plus de cent mille, lus quand la carte ou la recherche les demande. */
type ReadPoints = Readonly<Record<TiledSource, () => Float64Array>>;

/** Lit une valeur à la première demande, et la garde. */
function once<Value>(read: () => Value): () => Value {
  let kept: { readonly value: Value } | null = null;
  return () => (kept ??= { value: read() }).value;
}

/** Tous les noms, un morceau du monde à la fois. Ceux des relevés lus par morceaux ont leur liste, pour chercher sans ouvrir un seul morceau. */
function* listNames(whole: readonly Church[], read: ReadDocument, points: ReadPoints): Generator<NameList> {
  yield listOwnNames(whole);
  for (const source of TILED) {
    let first = 0;
    for (const [tile, lines] of (read<readonly (readonly string[])[]>(`${source}-names`) ?? []).entries()) {
      const end = first + lines.length;
      const writeId = (rank: number) => `${source}${tile}-${rank}`;
      yield { lines, points: points[source]().subarray(2 * first, 2 * end), writeId };
      first = end;
    }
  }
}

type Opened = { readonly update: ConfessioUpdate | null; readonly directory: ChurchDirectory | null };
const directories = new WeakMap<Library, Opened>();

/**
 * Annuaire de la bibliothèque ouverte ; `null` si elle n'a pas d'églises. Lu une fois par mise à jour.
 * @param update Horaires de Confessio reçus depuis le relevé.
 */
export function readChurchDirectory(
  library: Library | null,
  update: ConfessioUpdate | null = null,
): ChurchDirectory | null {
  if (library === null) return null;
  const known = directories.get(library);
  if (known !== undefined && known.update === update) return known.directory;
  const directory = openDirectory(library, update);
  directories.set(library, { update, directory });
  return directory;
}
