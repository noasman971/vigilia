/**
 * Recherche d'une église par son nom, parmi des dizaines de milliers. Les noms se replient ensemble, en un seul texte, une fois ;
 * chaque lettre tapée n'y cherche ensuite que des mots. Pur.
 */
import { foldName, type Point } from './church-geometry.ts';

/** Noms d'un relevé, et de quoi dire où est chacun. */
export type NameList = {
  /** « nom|commune ». */
  readonly lines: readonly string[];
  /** Latitude, longitude, dans le même ordre. */
  readonly points: Float64Array;
  writeId(rank: number): string;
};

export type FoundName = Point & { readonly id: string; readonly name: string; readonly town: string };

/** Liste repliée : une ligne par église, et le début de chacune. */
type FoldedList = NameList & { readonly text: string; readonly starts: Uint32Array };

function foldList(list: NameList): FoldedList {
  const text = `${foldName(list.lines.join('\n'))}\n`;
  const starts = new Uint32Array(list.lines.length);
  let start = 0;
  for (let rank = 0; rank < starts.length; rank++) {
    starts[rank] = start;
    start = text.indexOf('\n', start) + 1;
  }
  return { ...list, text, starts };
}

/** Rang de la ligne où tombe cette lettre. */
function findLine(starts: Uint32Array, at: number): number {
  let [low, high] = [0, starts.length - 1];
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if ((starts[middle] ?? 0) <= at) low = middle;
    else high = middle - 1;
  }
  return low;
}

/** Lignes qui ont tous les mots. Le plus long d'abord : c'est le plus rare. */
function* findLines({ text, starts }: FoldedList, words: readonly string[]) {
  const [rarest = '', ...others] = [...words].sort((one, other) => other.length - one.length);
  let at = starts.length === 0 ? -1 : text.indexOf(rarest);
  while (at >= 0) {
    const rank = findLine(starts, at);
    const end = text.indexOf('\n', at);
    const line = text.slice(starts[rank], end);
    if (others.every((word) => line.includes(word))) yield { rank, line };
    at = text.indexOf(rarest, end);
  }
}

type Candidate = {
  readonly list: FoldedList;
  readonly rank: number;
  readonly line: string;
  readonly gap: number;
};

/** Les plus proches, un seul par nom et commune. */
function keepNearest(limit: number) {
  const kept: Candidate[] = [];
  return {
    kept,
    isFull: () => kept.length === limit,
    /** Vrai : si loin, elle n'entrerait pas. */
    isTooFar: (gap: number) => kept.length === limit && gap >= (kept[limit - 1]?.gap ?? 0),
    add: (candidate: Candidate) => {
      const same = kept.findIndex(({ line }) => line === candidate.line);
      if (same >= 0 && (kept[same]?.gap ?? 0) <= candidate.gap) return;
      if (same >= 0) kept.splice(same, 1);
      const place = kept.findIndex(({ gap }) => gap > candidate.gap);
      kept.splice(place < 0 ? kept.length : place, 0, candidate);
      if (kept.length > limit) kept.pop();
    },
  };
}

/** Écart en degrés, au carré : assez juste pour ranger, et bien plus vite calculé qu'une distance. */
const measureGap = (lat: number, lon: number, near: Point, squeeze: number): number =>
  (lat - near.lat) ** 2 + ((lon - near.lon) * squeeze) ** 2;

function readName({ list, rank }: Candidate): FoundName {
  const [name = '', town = ''] = (list.lines[rank] ?? '').split('|');
  const [lat = 0, lon = 0] = list.points.subarray(2 * rank, 2 * rank + 2);
  return { id: list.writeId(rank), name, town, lat, lon };
}

/** @param readLists Lues à la première recherche : la plupart des visites n'en font pas. */
export function createNameSearch(readLists: () => readonly NameList[]) {
  let lists: readonly FoldedList[] | null = null;
  return (
    words: readonly string[],
    near: Point | null,
    limit: number,
    accepts: (found: FoundName) => boolean,
  ): readonly FoundName[] => {
    lists ??= readLists().map(foldList);
    const nearest = keepNearest(limit);
    const squeeze = near === null ? 1 : Math.cos((near.lat * Math.PI) / 180);
    for (const list of lists) {
      for (const { rank, line } of findLines(list, words)) {
        const [lat = 0, lon = 0] = [list.points[2 * rank], list.points[2 * rank + 1]];
        const gap = near === null ? 0 : measureGap(lat, lon, near, squeeze);
        if (!nearest.isTooFar(gap)) nearest.add({ list, rank, line, gap });
        // Sans lieu, les premières suffisent.
        if (near === null && nearest.isFull()) break;
      }
    }
    return nearest.kept.map(readName).filter(accepts);
  };
}
