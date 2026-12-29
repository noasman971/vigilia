/**
 * Signes de la carte des églises : une croix de consécration par église, comme celles peintes aux murs d'une église
 * consacrée, et un nombre par groupe. Chaque genre a sa forme ; la couleur ne fait que l'accompagner. Pur.
 */
import { CELL } from './map-cells.ts';
import { placeProjected, type MapScale } from './map-camera.ts';
import { measureClusterRadius, type Cluster } from './map-clusters.ts';

/** Heure connue, aucune heure connue, confession en cours, plusieurs églises. */
export type MarkKind = 'timed' | 'silent' | 'now' | 'group';
export type Mark = {
  readonly key: string;
  readonly kind: MarkKind;
  /** Église ; `null` : un groupe, ou une église vue de si loin qu'elle n'est pas ouverte. */
  readonly id: string | null;
  readonly count: number;
  readonly x: number;
  readonly y: number;
};

export type MarkKinds = { readonly silent: ReadonlySet<string>; readonly now: ReadonlySet<string> };

const chooseKind = ({ count, id }: Cluster, { silent, now }: MarkKinds): MarkKind => {
  // Sans identifiant, elle n'est pas ouverte : rien ne dit si son heure est connue.
  if (count > 1 || id === null) return 'group';
  if (silent.has(id)) return 'silent';
  return now.has(id) ? 'now' : 'timed';
};

/** Nom d'un groupe ou d'une église dans une vue. */
export const nameCluster = ({ id, x, y }: Cluster): string => id ?? `${x} ${y}`;

/** Signes d'une vue, sans celui de l'église touchée : il se dessine à part, plus grand. */
export const placeMarks = (
  clusters: readonly Cluster[],
  map: MapScale,
  kinds: MarkKinds,
  chosenId: string | null,
): readonly Mark[] =>
  clusters
    .filter(({ id }) => id === null || id !== chosenId)
    .map((cluster) => ({
      ...{ key: nameCluster(cluster), kind: chooseKind(cluster, kinds) },
      ...{ id: cluster.id, count: cluster.count, ...placeProjected(map, cluster.x, cluster.y) },
    }));

/** Rayon du disque d'une église, du cercle qui l'entoure quand on y confesse, et du bord clair qui les détache du fond. */
export const MARK = { disc: 11, ring: 16, ringLine: 2, hollowLine: 1.8, edge: 1.5 } as const;

/** Rayon du cercle posé sous les signes, au lieu d'où l'on cherche : aucun ne le couvre. */
export const OWN_HALO = 25;

export const measureMark = ({ kind, count }: Pick<Mark, 'kind' | 'count'>): number =>
  kind === 'group' ? measureClusterRadius(count) : kind === 'now' ? MARK.ring : MARK.disc;

export const writeCount = (count: number): string =>
  count < 10_000 ? String(count) : `${Math.round(count / 1000)}k`;

const round = (value: number): number => Math.round(value * 10) / 10;

/** Tracé d'un cercle. */
export const drawCircle = (x: number, y: number, radius: number): string => {
  const r = round(radius);
  return `M${round(x - radius)} ${round(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
};

/** Croix pattée : un bras, puis les trois autres. `size` : du milieu au bout d'un bras. */
export function drawCross(x: number, y: number, size: number): string {
  const [end, waist] = [size, size * 0.18];
  const wide = size * 0.4;
  const steps: readonly (readonly [number, number])[] = [
    [-waist, -waist],
    [-wide, -end],
    [wide, -end],
    [waist, -waist],
    [end, -wide],
    [end, wide],
    [waist, waist],
    [wide, end],
    [-wide, end],
    [-waist, waist],
    [-end, wide],
    [-end, -wide],
  ];
  return `M${steps.map(([right, down]) => `${round(x + right)} ${round(y + down)}`).join('L')}z`;
}

/** Bout des bras de la croix, sur un disque plein et dans un cercle creux. */
export const CROSS = { full: 6.4, hollow: 4.8 } as const;

/** Marge d'un carreau de signes : un signe posé à son bord n'y est pas coupé. */
export const MARK_MARGIN = 26;

/** Signes d'un carreau, un tracé par genre : quelques vues, pour des centaines d'églises. */
export type MarkCell = {
  readonly key: string;
  readonly left: number;
  readonly top: number;
  /** Bords clairs, sous tout le reste. */
  readonly edges: string;
  readonly hollows: string;
  readonly hollowCrosses: string;
  readonly rings: string;
  readonly discs: string;
  readonly crosses: string;
  readonly groups: string;
  readonly counts: readonly { readonly x: number; readonly y: number; readonly text: string }[];
};

type Draft = { -readonly [Key in keyof MarkCell]: MarkCell[Key] };

function addMark(cell: Draft, { x, y, kind, count }: Mark) {
  const { disc, ring, edge, hollowLine } = MARK;
  const right = x - cell.left + MARK_MARGIN;
  const down = y - cell.top + MARK_MARGIN;
  cell.edges += drawCircle(right, down, measureMark({ kind, count }) + edge);
  if (kind === 'group') {
    cell.groups += drawCircle(right, down, measureClusterRadius(count));
    cell.counts = [...cell.counts, { x: round(right), y: round(down), text: writeCount(count) }];
    return;
  }
  if (kind === 'silent') {
    cell.hollows += drawCircle(right, down, disc - hollowLine / 2);
    cell.hollowCrosses += drawCross(right, down, CROSS.hollow);
    return;
  }
  if (kind === 'now') cell.rings += drawCircle(right, down, ring - 1);
  cell.discs += drawCircle(right, down, disc);
  cell.crosses += drawCross(right, down, CROSS.full);
}

const EMPTY = { edges: '', hollows: '', hollowCrosses: '', rings: '', discs: '', crosses: '', groups: '' };

/** Range les signes par carreau. Les tracés partent du coin du carreau, sa marge comprise. */
export function drawMarks(marks: readonly Mark[]): readonly MarkCell[] {
  const cells = new Map<string, Draft>();
  for (const mark of marks) {
    const [column, row] = [Math.floor(mark.x / CELL), Math.floor(mark.y / CELL)];
    const key = `${column} ${row}`;
    const cell = cells.get(key) ?? { key, left: column * CELL, top: row * CELL, ...EMPTY, counts: [] };
    addMark(cell, mark);
    cells.set(key, cell);
  }
  return [...cells.values()];
}

/** Doigt au plus loin du bord d'un signe, en dp. */
const TAP_REACH = 13;

/** Signe sous le doigt, le plus proche ; `null` : aucun. */
export function findMark(marks: readonly Mark[], x: number, y: number): Mark | null {
  let best: { readonly mark: Mark; readonly distance: number } | null = null;
  for (const mark of marks) {
    const distance = Math.hypot(mark.x - x, mark.y - y) - measureMark(mark);
    if (distance < (best?.distance ?? TAP_REACH)) best = { mark, distance };
  }
  return best?.mark ?? null;
}
