/** Ligne lue dans une page : un bloc, et la part déjà passée. Pur. */

/** Lieu lu. Pas des pixels : il tient si la taille du texte change. */
export type LinePlace = {
  readonly blockId: string;
  /** Part du bloc déjà passée. */
  readonly part: number;
};

/** Ligne où la page s'est arrêtée. */
export type RestPlace = LinePlace & {
  /** Vrai : la dernière ligne du texte est à l'écran, au-dessus de la barre. Il n'y a plus rien à y reprendre. */
  readonly isEndInView: boolean;
};

/** Écart de part qu'une remise en page peut causer sans que personne ait défilé. */
const PART_TOLERANCE = 0.02;

/** Vrai si le lecteur n'a pas bougé : une remise en page redonne la même place. */
export function isSamePlace(first: LinePlace | null, second: LinePlace): boolean {
  return first?.blockId === second.blockId && Math.abs(first.part - second.part) <= PART_TOLERANCE;
}
