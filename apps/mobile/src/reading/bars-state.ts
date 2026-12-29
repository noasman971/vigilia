/**
 * Quand les barres s'effacent. Elles suivent la distance parcourue, pas la vitesse du doigt : 24 dp vers le bas
 * les effacent, 36 dp vers le haut les rappellent. Fonctions pures, appelées par le défilement.
 */

/** `anchor` : hauteur de défilement d'où la distance se compte. */
export type BarsState = { readonly hidden: boolean; readonly anchor: number };

const HIDE_AFTER = 24;
const SHOW_AFTER = 36;
/** Tout en haut de la page, les barres restent, ou reviennent. */
const NEVER_HIDDEN_ABOVE = 90;
const ALWAYS_SHOWN_ABOVE = 40;

/** État posé par une touche ou un retour : la distance se compte depuis le prochain défilement. */
export function restartBars(hidden: boolean): BarsState {
  'worklet';
  return { hidden, anchor: hidden ? -Infinity : Infinity };
}

/**
 * État suivant pour un défilement à `y`. `isFrozen` : saut ou ligne regardée remise en place, rien ne bouge.
 * `isLocked` : les barres restent.
 */
export function nextBarsState(state: BarsState, y: number, isFrozen: boolean, isLocked: boolean): BarsState {
  'worklet';
  if (isLocked) return { hidden: false, anchor: y };
  if (isFrozen) return { hidden: state.hidden, anchor: y };
  if (state.hidden) {
    const lowest = Math.max(state.anchor, y);
    const isBack = lowest - y >= SHOW_AFTER || y < ALWAYS_SHOWN_ABOVE;
    return isBack ? { hidden: false, anchor: y } : { hidden: true, anchor: lowest };
  }
  const highest = Math.min(state.anchor, y);
  const isGone = y - highest >= HIDE_AFTER && y > NEVER_HIDDEN_ABOVE;
  return isGone ? { hidden: true, anchor: y } : { hidden: false, anchor: highest };
}
