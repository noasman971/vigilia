/**
 * Recherche d'une église par son nom, parmi plus de cent mille. Les noms se replient morceau par morceau, une fois ; chaque lettre
 * tapée n'y cherche ensuite que des mots, du morceau le plus proche au plus lointain. Pur.
 */
import { foldName, type Point } from './church-geometry.ts';
import type { Box } from './church-types.ts';
import { createStagedList } from './staged-list.ts';

/** Noms d'un morceau d'un relevé, et de quoi dire où est chacun. */
export type NameList = {
  /** « nom|commune ». */
  readonly lines: readonly string[];
  /** Latitude, longitude, dans le même ordre. */
  readonly points: Float64Array;
  writeId(rank: number): string;
};

export type FoundName = Point & { readonly id: string; readonly name: string; readonly town: string };

/** Morceau replié : une ligne par église, le début de chacune, puis la fin du texte. */
type FoldedList = NameList & {
  readonly text: string;
  readonly starts: Uint32Array;
  /** Cadre de ses églises. */
  readonly box: Box;
};

function foldList(list: NameList): FoldedList {
  const text = `${foldName(list.lines.join('\n'))}\n`;
  const starts = new Uint32Array(list.lines.length + 1);
  for (let rank = 0; rank < list.lines.length; rank++) {
    starts[rank + 1] = text.indexOf('\n', starts[rank]) + 1;
  }
  return { ...list, text, starts, box: measureBox(list) };
}

const WHOLE_WORLD: Box = [-90, -180, 90, 180];

function measureBox({ lines, points }: NameList): Box {
  // Un point manque : l'église peut être n'importe où.
  if (points.length < 2 * lines.length) return WHOLE_WORLD;
  let [south, west, north, east] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let index = 0; index < points.length; index += 2) {
    const lat = points[index] ?? 0;
    const lon = points[index + 1] ?? 0;
    south = Math.min(south, lat);
    west = Math.min(west, lon);
    north = Math.max(north, lat);
    east = Math.max(east, lon);
  }
  return [south, west, north, east];
}

/** Lieu d'où l'on cherche, et de combien ses degrés de longitude se serrent. */
type Near = Point & { readonly squeeze: number };

const describeNear = (point: Point): Near => ({
  ...point,
  squeeze: Math.cos((point.lat * Math.PI) / 180),
});

/** Écart en degrés, au carré : assez juste pour ranger, et bien plus vite calculé qu'une distance. */
const measureGap = (down: number, across: number, { squeeze }: Near): number =>
  down ** 2 + (across * squeeze) ** 2;

/** Aucune église de ce cadre n'est plus près. */
const measureBoxGap = ([south, west, north, east]: Box, near: Near): number =>
  measureGap(
    Math.max(0, south - near.lat, near.lat - north),
    Math.max(0, west - near.lon, near.lon - east),
    near,
  );

type Candidate = {
  readonly list: FoldedList;
  readonly rank: number;
  /** Rang du morceau : à écart égal, l'ordre des relevés. */
  readonly listRank: number;
  readonly line: string;
  readonly gap: number;
};
type Ranked = Pick<Candidate, 'gap' | 'listRank' | 'rank'>;

const compare = (one: Ranked, other: Ranked): number =>
  one.gap - other.gap || one.listRank - other.listRank || one.rank - other.rank;

/** Les plus proches, un seul par nom et commune. L'ordre où elles arrivent ne change rien. */
function keepNearest(limit: number) {
  const kept: Candidate[] = [];
  const isFull = () => kept.length === limit;
  const readLast = (): Candidate | undefined => kept[limit - 1];
  return {
    kept,
    isFull,
    /** Vrai : rien d'aussi loin n'entrerait. */
    isBeyond: (gap: number) => gap > (readLast()?.gap ?? Infinity),
    /** Vrai : elle n'entrerait pas. */
    isTooFar: (candidate: Ranked) => {
      const last = readLast();
      return last !== undefined && compare(candidate, last) >= 0;
    },
    add: (candidate: Candidate) => {
      const same = kept.findIndex(({ line }) => line === candidate.line);
      const former = kept[same];
      if (former !== undefined && compare(former, candidate) <= 0) return;
      if (former !== undefined) kept.splice(same, 1);
      const place = kept.findIndex((other) => compare(candidate, other) < 0);
      kept.splice(place < 0 ? kept.length : place, 0, candidate);
      if (kept.length > limit) kept.pop();
    },
  };
}
type Nearest = ReturnType<typeof keepNearest>;

/** Ajoute les églises d'un morceau qui ont tous les mots. */
function searchList(
  list: FoldedList,
  listRank: number,
  [rarest = '', ...others]: readonly string[],
  near: Near | null,
  nearest: Nearest,
): void {
  const { text, starts, points } = list;
  let rank = 0;
  for (let at = text.indexOf(rarest); at >= 0; at = text.indexOf(rarest, starts[rank + 1])) {
    while ((starts[rank + 1] ?? Infinity) <= at) rank += 1;
    const lat = points[2 * rank] ?? 0;
    const lon = points[2 * rank + 1] ?? 0;
    const gap = near === null ? 0 : measureGap(lat - near.lat, lon - near.lon, near);
    if (nearest.isTooFar({ gap, listRank, rank })) {
      // Sans lieu, les premières suffisent.
      if (near === null) return;
      continue;
    }
    const line = text.slice(starts[rank], (starts[rank + 1] ?? 0) - 1);
    if (others.every((word) => line.includes(word))) nearest.add({ list, rank, listRank, line, gap });
  }
}

function readName({ list, rank }: Candidate): FoundName {
  const [name = '', town = ''] = (list.lines[rank] ?? '').split('|');
  const [lat = 0, lon = 0] = list.points.subarray(2 * rank, 2 * rank + 2);
  return { id: list.writeId(rank), name, town, lat, lon };
}

function* foldLists(lists: Iterable<NameList>): Generator<readonly FoldedList[]> {
  for (const list of lists) yield [foldList(list)];
}

export type NameSearch = {
  /** Lit et replie les noms avant la première recherche, un morceau à la fois. */
  prepare(): Iterator<unknown, unknown>;
  /**
   * @param words Mots repliés ; aucun : rien.
   * @param accepts Dernier mot sur chacune de celles qui se montreraient.
   */
  find(
    words: readonly string[],
    near: Point | null,
    limit: number,
    accepts: (found: FoundName) => boolean,
  ): readonly FoundName[];
};

/** @param readLists Lues à la première recherche, ou avant par `prepare` : bien des visites n'en font pas. */
export function createNameSearch(readLists: () => Iterable<NameList>): NameSearch {
  const folded = createStagedList(() => foldLists(readLists()));
  return {
    prepare: folded.prepare,
    find: (words, point, limit, accepts) => {
      // Le mot le plus long d'abord : c'est le plus rare.
      const sorted = [...words].filter((word) => word !== '').sort((one, other) => other.length - one.length);
      if (sorted.length === 0) return [];
      const near = point === null ? null : describeNear(point);
      const nearest = keepNearest(limit);
      const lists = folded.readAll().map((list, listRank) => ({
        ...{ list, listRank },
        gap: near === null ? 0 : measureBoxGap(list.box, near),
      }));
      // Du plus proche au plus lointain : dès qu'une douzaine est trouvée, le reste du monde ne se lit pas.
      for (const { list, listRank, gap } of lists.sort((one, other) => one.gap - other.gap)) {
        if (nearest.isBeyond(gap)) break;
        searchList(list, listRank, sorted, near, nearest);
      }
      return nearest.kept.map(readName).filter(accepts);
    },
  };
}
