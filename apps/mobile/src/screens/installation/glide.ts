/** Course d'une valeur vers une autre, à vitesse constante : la lampe descend avec la progression. */

/**
 * Valeur atteinte après une part du temps.
 * @param share Part du temps écoulée ; hors de 0 à 1, elle est ramenée au bout le plus proche.
 */
export function glide(from: number, to: number, share: number): number {
  if (share >= 1) return to;
  return from + (to - from) * Math.max(0, share);
}
