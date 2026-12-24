/**
 * Calcul de plusieurs jours sans bloquer l'écran : par tranches courtes, la main rendue entre deux.
 */

/** Durée d'une tranche : la moitié d'une image à 60 par seconde. */
const SLICE_MS = 8;

export type RangeOptions = {
  /** Arrêt demandé : écran quitté, autre mois choisi. */
  readonly signal: { readonly aborted: boolean };
  /** Calcule un jour et garde son résultat. */
  onDay(date: string): void;
};

/**
 * Appelle `onDay` pour chaque date, dans l'ordre donné : mettre d'abord ce qui est à l'écran. La première
 * tranche est synchrone.
 * @returns Vrai si toutes les dates sont passées, faux si l'arrêt a été demandé avant.
 */
export async function computeRange(
  dates: readonly string[],
  { signal, onDay }: RangeOptions,
): Promise<boolean> {
  let sliceStart = performance.now();
  for (const date of dates) {
    if (performance.now() - sliceStart >= SLICE_MS) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      sliceStart = performance.now();
    }
    if (signal.aborted) return false;
    onDay(date);
  }
  return true;
}
