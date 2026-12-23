/** Passage d'un jour à l'autre, dans le fuseau du téléphone. */

/** Marge après minuit : un minuteur peut partir une fraction de seconde trop tôt. */
const MARGIN_MS = 250;

/**
 * Durée jusqu'au jour suivant. Minuit est demandé au calendrier du téléphone, pas compté en heures : un
 * jour de changement d'heure en a 23 ou 25.
 * @param now Instant présent.
 * @returns Millisecondes, toujours positives.
 */
export function countMillisecondsToNextDay(now: Date): number {
  const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.max(0, nextDay.getTime() - now.getTime()) + MARGIN_MS;
}
