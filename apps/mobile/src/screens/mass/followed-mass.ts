/**
 * Messe que l'écran « Messe » montre, ou montrait en dernier. Une prière de l'ordinaire cherchée y ramène, un
 * jour à plusieurs messes. En mémoire seulement : l'app fermée, il n'en reste rien.
 */
import type { MassAddress } from './mass-place.ts';

let followed: MassAddress | null = null;

export function noteFollowedMass({ date, massNumber }: MassAddress): void {
  followed = { date, massNumber };
}

/** Numéro de cette messe si elle est de ce jour ; `null` : aucune. */
export const findFollowedMassNumber = (date: string): number | null =>
  followed?.date === date ? followed.massNumber : null;
