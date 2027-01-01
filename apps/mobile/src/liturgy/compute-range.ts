/**
 * Calculs longs sans bloquer l'écran : par tranches courtes, la main rendue entre deux.
 */
import { waitForFreeTime } from '../device/free-time.ts';

/** Durée d'une tranche : la moitié d'une image à 60 par seconde. */
const SLICE_MS = 8;

/** Arrêt demandé : écran quitté, autre mois choisi. */
export type SliceSignal = { readonly aborted: boolean };

export type SliceOptions<Item> = {
  readonly signal: SliceSignal;
  /** Calcule un élément et garde son résultat. */
  onItem(item: Item): void;
};

/**
 * Appelle `onItem` pour chaque élément, dans l'ordre donné : mettre d'abord ce qui est à l'écran. La première
 * tranche est synchrone.
 * @returns Vrai si tous les éléments sont passés, faux si l'arrêt a été demandé avant.
 */
export async function computeInSlices<Item>(
  items: readonly Item[],
  { signal, onItem }: SliceOptions<Item>,
): Promise<boolean> {
  let sliceStart = performance.now();
  for (const item of items) {
    if (performance.now() - sliceStart >= SLICE_MS) {
      await waitForFreeTime();
      sliceStart = performance.now();
    }
    if (signal.aborted) return false;
    onItem(item);
  }
  return true;
}

export type RangeOptions = {
  readonly signal: SliceSignal;
  /** Calcule un jour et garde son résultat. */
  onDay(date: string): void;
};

/** `computeInSlices` pour des jours. */
export const computeRange = (dates: readonly string[], { signal, onDay }: RangeOptions): Promise<boolean> =>
  computeInSlices(dates, { signal, onItem: onDay });
