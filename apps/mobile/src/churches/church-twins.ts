/**
 * Une église présente dans deux relevés ne se montre qu'une fois. Les jumelles se cherchent par zone, à la première demande :
 * ouvrir un coin de France ne refait pas le reste. Pur.
 */
import { foldName, measureDistance, type Point } from './church-geometry.ts';
import type { Box, Church, ChurchSource } from './church-types.ts';

const RANKS: Readonly<Record<ChurchSource, number>> = { m: 0, c: 1, p: 2, l: 3, e: 4, i: 5, o: 8 };
/** Une église sans horaire passe après l'annuaire qui en a un ; d'abord celle dont le site annonce les confessions. */
const SILENT_RANKS: Partial<Record<ChurchSource, number>> = { p: 6, c: 7 };
/** Deux fiches d'une même église : à moins de 90 m, ou de 500 m avec un mot du nom en commun. */
const SAME = { near: 0.09, named: 0.5, wordLength: 4 } as const;
/**
 * Plus serré pour un lieu de la messe traditionnelle : sa chapelle peut être à deux rues de l'église paroissiale, et l'app
 * dirait alors d'une paroisse qu'elle est à une communauté.
 */
const SAME_TRADITIONAL = { near: 0.04, named: 0.09 } as const;
/** Degrés de latitude au-delà desquels deux lieux sont à plus de 500 m. */
const SAME_DEGREES = 0.0046;
const CELL = 100;
/** Zones d'un demi-degré, et ce qui déborde de l'une sur l'autre : une jumelle peut être de l'autre côté. */
const ZONES_PER_DEGREE = 2;
const MARGIN = 0.02;
const COMMON_WORDS = new Set(
  (
    'saint sainte saints santa santo sant sankt heilige church catholic parish eglise igreja iglesia chiesa parroquia ' +
    'paroquia capilla capela chapelle chapel cathedral cathedrale catedral basilique basilica notre dame nuestra senora ' +
    'nossa lady'
  ).split(' '),
);

const readRank = ({ source, sentences = [], dates = [], rules = [] }: Church): number =>
  (sentences.length + dates.length + rules.length === 0 ? SILENT_RANKS[source] : undefined) ?? RANKS[source];

const listOwnWords = (name: string): string[] =>
  foldName(name)
    .split(/[^a-z0-9]+/u)
    .filter((word) => word.length >= SAME.wordLength && !COMMON_WORDS.has(word));

function isSameChurch(church: Church, other: Church): boolean {
  if (other.source === church.source || Math.abs(other.lat - church.lat) > SAME_DEGREES) return false;
  const { near, named } = church.source === 'o' ? SAME_TRADITIONAL : SAME;
  const distance = measureDistance(church, other);
  if (distance < near) return true;
  if (distance >= named) return false;
  const words = listOwnWords(church.name);
  return listOwnWords(other.name).some((word) => words.includes(word));
}

const NEIGHBOURS = [-1, 0, 1].flatMap((down) => [-1, 0, 1].map((right) => [down, right] as const));
/** Une case, en un seul nombre : une ligne en a moins de cent mille. */
const nameCell = (row: number, column: number): number => row * 100_000 + column;

/** Église déjà rangée qui est la même que celle-ci, dans un autre relevé. */
function findSame(church: Church, cells: ReadonlyMap<number, readonly Church[]>): Church | null {
  const [row, column] = [Math.round(church.lat * CELL), Math.round(church.lon * CELL)];
  for (const [down, right] of NEIGHBOURS) {
    const same = cells
      .get(nameCell(row + down, column + right))
      ?.find((other) => isSameChurch(church, other));
    if (same !== undefined) return same;
  }
  return null;
}

/** Ce qu'un relevé sait de la messe et de la communauté d'une église vaut pour toutes ses fiches. */
function shareRite(shown: readonly Church[], others: ReadonlyMap<string, readonly Church[]>) {
  const told = new Map<string, Church>();
  for (const church of shown) {
    const cards = [church, ...(others.get(church.id) ?? [])];
    if (cards.length === 1 || !cards.some(({ isTraditional }) => isTraditional)) continue;
    // Celle d'OpenStreetMap d'abord : son étiquette nomme la communauté, les autres la laissent lire dans un nom.
    const community = cards.findLast((card) => card.community !== undefined)?.community;
    for (const card of cards)
      told.set(card.id, { ...card, isTraditional: true, ...(community === undefined ? {} : { community }) });
  }
  return told;
}

type Sorted = {
  readonly shown: readonly Church[];
  /** Fiches de la même église, par identifiant. */
  readonly twins: ReadonlyMap<string, ReadonlySet<string>>;
  /** Fiches complétées par ce qu'en dit une autre. */
  readonly told: ReadonlyMap<string, Church>;
};

/** Range des églises : une seule par lieu, et ses autres fiches à part. */
function sortOut(all: readonly Church[]): Sorted {
  const cells = new Map<number, Church[]>();
  const shown: Church[] = [];
  const twins = new Map<string, Set<string>>();
  const others = new Map<string, Church[]>();
  for (const church of [...all].sort((one, other) => readRank(one) - readRank(other))) {
    const same = findSame(church, cells);
    if (same !== null) {
      others.set(same.id, [...(others.get(same.id) ?? []), church]);
      for (const [one, other] of [[same, church] as const, [church, same] as const])
        twins.set(one.id, (twins.get(one.id) ?? new Set()).add(other.id));
      continue;
    }
    shown.push(church);
    const cell = nameCell(Math.round(church.lat * CELL), Math.round(church.lon * CELL));
    const own = cells.get(cell);
    if (own === undefined) cells.set(cell, [church]);
    else own.push(church);
  }
  const told = shareRite(shown, others);
  return { shown: shown.map((church) => told.get(church.id) ?? church), twins, told };
}

type Zone = {
  readonly churches: Church[];
  hasTraditional: boolean;
  /** `null` : une église s'y est ajoutée depuis. */
  sorted: Sorted | null;
};

const readZone = (degrees: number): number => Math.floor(degrees * ZONES_PER_DEGREE);
const nameZone = (row: number, column: number): number => row * 1000 + column;
const nameHome = ({ lat, lon }: Point): number => nameZone(readZone(lat), readZone(lon));
const NOWHERE: Sorted = { shown: [], twins: new Map(), told: new Map() };

export type ChurchShelf = {
  add(church: Church): void;
  find(id: string): Church | null;
  /** Fiches de la même église dans les autres relevés. */
  findOthers(id: string): readonly Church[];
  /** Églises d'un cadre, une fois chacune. */
  listWithin(box: Box): readonly Church[];
  /** Celles de la messe traditionnelle, où qu'elles soient. */
  listTraditional(): readonly Church[];
};

/** Églises ouvertes jusqu'ici, rangées par zone. */
export function createChurchShelf(): ChurchShelf {
  const known = new Map<string, Church>();
  const zones = new Map<number, Zone>();
  const sort = (name: number): Sorted => {
    const zone = zones.get(name);
    if (zone === undefined) return NOWHERE;
    zone.sorted ??= sortOut(zone.churches);
    return zone.sorted;
  };
  const listOwn = (name: number): Church[] => sort(name).shown.filter((church) => nameHome(church) === name);
  const find = (id: string): Church | null => {
    const church = known.get(id);
    return church === undefined ? null : (sort(nameHome(church)).told.get(id) ?? church);
  };
  return {
    find,
    add: (church) => {
      const { lat, lon } = church;
      known.set(church.id, church);
      const rows = new Set([readZone(lat - MARGIN), readZone(lat + MARGIN)]);
      const columns = new Set([readZone(lon - MARGIN), readZone(lon + MARGIN)]);
      for (const row of rows) {
        for (const column of columns) {
          const name = nameZone(row, column);
          const zone = zones.get(name) ?? { churches: [], hasTraditional: false, sorted: null };
          zone.churches.push(church);
          zone.hasTraditional ||= church.isTraditional;
          zone.sorted = null;
          zones.set(name, zone);
        }
      }
    },
    findOthers: (id) => {
      const church = known.get(id);
      if (church === undefined) return [];
      return [...(sort(nameHome(church)).twins.get(id) ?? [])].flatMap((other) => find(other) ?? []);
    },
    listWithin: ([south, west, north, east]) => {
      const churches: Church[] = [];
      for (let row = readZone(south); row <= readZone(north); row++) {
        for (let column = readZone(west); column <= readZone(east); column++) {
          for (const church of listOwn(nameZone(row, column))) {
            const { lat, lon } = church;
            if (lat >= south && lat <= north && lon >= west && lon <= east) churches.push(church);
          }
        }
      }
      return churches;
    },
    listTraditional: () =>
      [...zones].flatMap(([name, { hasTraditional }]) =>
        hasTraditional ? listOwn(name).filter(({ isTraditional }) => isTraditional) : [],
      ),
  };
}
