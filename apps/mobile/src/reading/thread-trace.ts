/**
 * Le fil de la lecture : où se posent les nœuds et la lampe pour une page donnée.
 *
 * Le fil garde la durée de la prière (une longue partie prend plus de fil), mais deux nœuds ne se touchent
 * jamais : chaque écart a un minimum, le reste se partage selon la longueur. Fonctions pures ; celles que le
 * défilement appelle à chaque image sont des worklets.
 */

/** Hauteur de l'œil : la partie lue est celle qui a passé cette part de l'écran. */
export const READING_LINE = 0.38;

/** Place du premier nœud, sous le haut de la page. */
export const THREAD_TOP = 28;

const THREAD_BOTTOM = 30;
const SHORTEST_THREAD_END = 60;
const NODE_GAP = 13;
/** Part du fil que les écarts minimaux peuvent prendre, quand les nœuds sont nombreux. */
const LARGEST_GAP_SHARE = 0.82;

/** Mesures d'une page de lecture, en dp. */
export type PageHeights = {
  readonly viewport: number;
  readonly content: number;
  readonly bottomBar: number;
};

/** Points du fil : part du défilement (de 0 à 1) et place en dp. Le premier et le dernier sont les bouts. */
export type ThreadTrace = { readonly fractions: readonly number[]; readonly positions: readonly number[] };

/** Défilement le plus grand ; jamais 0, car il divise. */
export function computeMaxScroll(heights: Pick<PageHeights, 'viewport' | 'content'>): number {
  return Math.max(1, heights.content - heights.viewport);
}

/** Fil d'une page dont les repères commencent à `markTops` (dp, dans l'ordre du texte). */
export function computeThreadTrace(markTops: readonly number[], heights: PageHeights): ThreadTrace {
  const maxScroll = computeMaxScroll(heights);
  const end = Math.max(SHORTEST_THREAD_END, heights.viewport - heights.bottomBar - THREAD_BOTTOM);
  const gapCount = Math.max(0, markTops.length - 1);
  const gap = gapCount > 0 ? Math.min(NODE_GAP, ((end - THREAD_TOP) * LARGEST_GAP_SHARE) / gapCount) : 0;
  const shared = end - THREAD_TOP - gap * gapCount;
  const fractions = [0];
  const positions = [THREAD_TOP];
  let previous = 0;
  let position = THREAD_TOP;
  markTops.forEach((top, index) => {
    const fraction = Math.min(1, Math.max(previous, (top - heights.viewport * READING_LINE) / maxScroll));
    position += shared * (fraction - previous) + (index > 0 ? gap : 0);
    previous = fraction;
    fractions.push(fraction);
    positions.push(position);
  });
  return { fractions: [...fractions, 1], positions: [...positions, end] };
}

/** Place de la lampe pour une part du défilement. */
export function interpolateLamp(fraction: number, trace: ThreadTrace): number {
  'worklet';
  const { fractions, positions } = trace;
  const wanted = Math.min(1, Math.max(0, fraction));
  let next = 1;
  while (next < fractions.length - 1 && fractions[next]! < wanted) next += 1;
  const from = fractions[next - 1]!;
  const to = fractions[next]!;
  const top = positions[next - 1]!;
  const bottom = positions[next]!;
  return to > from ? top + ((wanted - from) / (to - from)) * (bottom - top) : bottom;
}

/** Repère de la ligne `line` : le dernier qui commence au-dessus d'elle, le premier sinon. */
export function findMarkIndex(line: number, markTops: readonly number[]): number {
  'worklet';
  let low = 0;
  let high = markTops.length - 1;
  let found = 0;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (markTops[middle]! <= line) {
      found = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return found;
}
