/** Ce que l'app fait dire quand une phrase d'état change, et ce que le téléphone lit déjà seul. Pur. */

export type StatusChange = {
  /** Phrase d'avant ; `undefined` au premier rendu. */
  readonly previous: string | null | undefined;
  /** Phrase montrée ; `null` : rien à dire. */
  readonly sentence: string | null;
  /** Vrai : la phrase est une nouvelle dès qu'elle arrive avec son écran. */
  readonly isNews: boolean;
  /** Vrai si le téléphone relit seul une zone qui change (Android). */
  readonly hasLiveRegions: boolean;
};

/** Phrase à faire dire, ou `null`. */
export function selectAnnouncement({
  previous,
  sentence,
  isNews,
  hasLiveRegions,
}: StatusChange): string | null {
  if (sentence === previous) return null;
  // Arrivée avec son écran, la phrase n'a pas changé : aucun téléphone ne la lit seul.
  if (previous === undefined) return isNews ? sentence : null;
  return hasLiveRegions ? null : sentence;
}
