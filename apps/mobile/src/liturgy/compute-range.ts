/**
 * Calculs longs sans bloquer l'écran : par tranches courtes, la main rendue entre deux.
 */
import { waitForFreeTime } from '../device/free-time.ts';

/** Durée d'une tranche : la moitié d'une image à 60 par seconde. */
const SLICE_MS = 8;

/** Arrêt demandé : écran quitté, autre mois choisi. */
export type SliceSignal = { readonly aborted: boolean };

type SliceTiming = {
  readonly signal: SliceSignal;
  /** Vrai : rien à l'écran n'attend ce calcul. Sa première tranche aussi passe alors après les gestes et les rendus. */
  readonly isBackground?: boolean;
};

export type SliceOptions<Item> = SliceTiming & {
  /** Calcule un élément et garde son résultat. */
  onItem(item: Item): void;
};

/**
 * Appelle `onItem` pour chaque élément, dans l'ordre donné : mettre d'abord ce qui est à l'écran. La première
 * tranche est synchrone, sauf pour un calcul de fond.
 * @returns Vrai si tous les éléments sont passés, faux si l'arrêt a été demandé avant.
 */
export async function computeInSlices<Item>(
  items: readonly Item[],
  { signal, isBackground = false, onItem }: SliceOptions<Item>,
): Promise<boolean> {
  if (isBackground) await waitForFreeTime();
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

export type RangeOptions = SliceTiming & {
  /** Calcule un jour et garde son résultat. */
  onDay(date: string): void;
};

/** `computeInSlices` pour des jours. */
export const computeRange = (
  dates: readonly string[],
  { onDay, ...timing }: RangeOptions,
): Promise<boolean> => computeInSlices(dates, { ...timing, onItem: onDay });
