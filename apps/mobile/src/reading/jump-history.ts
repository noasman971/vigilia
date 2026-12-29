/**
 * Les sauts : la place quittée n'est jamais perdue. Tant qu'on n'a pas lu trois écrans, on cherche encore, et
 * le premier départ reste le bon. Fonctions pures.
 */
import type { ReadingAnchor } from './reading-anchor.ts';
import type { StepDirection } from './reading-types.ts';

/** Saut fait : d'où il partait, et où il est arrivé. */
export type Jump = {
  readonly from: ReadingAnchor;
  /** Étape quittée (partie ou psaume), pour « Revenir à : … ». */
  readonly fromStepId: string;
  /** Flèche qui l'a fait, ou `null` (liste des parties). */
  readonly arrow: StepDirection | null;
  /** Défilement à l'arrivée. */
  readonly arrival: number;
};

/** « Revenir à : … » reste proposé tant qu'on a lu moins de trois écrans depuis l'arrivée. */
export const RETURN_SCREENS = 3;

/** Ce qu'un nouveau saut doit faire : défaire le dernier, ou partir en gardant `kept`. */
export type JumpPlan =
  | { readonly kind: 'undo'; readonly to: ReadingAnchor; readonly kept: readonly Jump[] }
  | { readonly kind: 'go'; readonly kept: readonly Jump[] };

/** Prépare un saut demandé au défilement `y`. */
export function planJump(
  jumps: readonly Jump[],
  arrow: StepDirection | null,
  y: number,
  viewportHeight: number,
): JumpPlan {
  const last = jumps.at(-1);
  if (last === undefined) return { kind: 'go', kept: [] };
  const screensRead = Math.abs(y - last.arrival) / viewportHeight;
  const isUndone = arrow !== null && last.arrow !== null && arrow !== last.arrow && screensRead < 1;
  if (isUndone) return { kind: 'undo', to: last.from, kept: jumps.slice(0, -1) };
  return { kind: 'go', kept: screensRead > RETURN_SCREENS ? [] : jumps };
}
