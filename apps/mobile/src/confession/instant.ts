/**
 * Instant et durée, sommeil du téléphone compris (ADR 0013, section 7). Pur : l'appelant lit les horloges.
 *
 * Aucune des deux ne suffit seule. Celle de l'app s'arrête quand le téléphone dort : un carnet laissé des heures écran éteint
 * paraîtrait n'avoir attendu que quelques secondes. L'heure du téléphone compte le sommeil, mais elle se règle.
 */
export type Instant = {
  /** `performance.now()`. Ne recule jamais. */
  readonly awake: number;
  /** `Date.now()`. */
  readonly clock: number;
};

/** Millisecondes passées : la plus longue des deux mesures. Une heure avancée peut fermer trop tôt, jamais garder ouvert. */
export const countElapsed = (since: Instant, now: Instant): number =>
  Math.max(now.awake - since.awake, now.clock - since.clock);

/** Vrai si l'heure du téléphone a reculé : elle ne dit plus combien de temps il a dormi. */
export const hasClockGoneBack = (since: Instant, now: Instant): boolean => now.clock < since.clock;
