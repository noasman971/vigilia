/**
 * La page s'est arrêtée : est-ce le lecteur qui l'a menée là ? Tourner le téléphone la fait défiler toute seule (texte
 * plus court, ancrage natif) ; relire alors la ligne d'après la hauteur ferait perdre la place, un peu à chaque tour.
 * Fonction pure.
 */

/** Écart toléré entre la ligne tenue et la page, en dp : arrondis au pixel compris, moins d'une ligne. */
const PLACE_TOLERANCE = 6;
/** Une même page, mesurée deux fois, change de quelques millionièmes selon le défilement. */
const HEIGHT_TOLERANCE = 1;

/** Vrai si la page est là où son lieu la veut. */
export const isAtPlace = (y: number, placeY: number): boolean => Math.abs(y - placeY) <= PLACE_TOLERANCE;

/** Arrêt de la page. */
export type PageRest = {
  /** Défilement à l'arrêt. */
  readonly y: number;
  /** Défilement où la ligne tenue est à sa place ; `null` : aucune ligne tenue, le doigt a repris la page. */
  readonly heldY: number | null;
  /** Hauteur du texte, et la même aux dernières mesures. */
  readonly contentHeight: number;
  readonly measuredHeight: number;
  /** Vrai : la page vient d'être refaite, et peut encore bouger sans le lecteur. */
  readonly isSettling: boolean;
};

/**
 * Ce que dit un arrêt.
 * - `wait` : la hauteur ne correspond plus au texte ; les nouvelles mesures arrivent.
 * - `keep` : la ligne tenue est à sa place.
 * - `putBack` : la mise en page l'a déplacée ; la remettre.
 * - `read` : le lecteur a bougé, au doigt ou par le lecteur d'écran, qui n'annonce pas de geste ; relever la ligne.
 */
export type RestVerdict = 'wait' | 'keep' | 'putBack' | 'read';

/** Juge un arrêt de la page. */
export function judgeRest(rest: PageRest): RestVerdict {
  const { y, heldY, contentHeight, measuredHeight, isSettling } = rest;
  if (Math.abs(contentHeight - measuredHeight) > HEIGHT_TOLERANCE) return 'wait';
  if (heldY === null) return 'read';
  if (isAtPlace(y, heldY)) return 'keep';
  return isSettling ? 'putBack' : 'read';
}
