/** Gestes sur la page du chapelet, lus au moment où le doigt se lève. Pur. */

export type TouchPoint = { readonly x: number; readonly y: number };

/** Glissement de côté, en dp : au moins cette distance (maquette C). */
const SWIPE_DISTANCE = 60;
/** Un pouce posé sans regarder bouge un peu : jusqu'à cette distance, en dp, c'est une touche. */
const TAP_SLOP = 24;
/** Deux touches plus proches que cette durée n'en font qu'une. À essayer sur un vrai téléphone. */
const BOUNCE_MS = 350;

/**
 * Ce que veut un geste. Une touche avance ; glisser vers la droite recule, vers la gauche avance. Sans limite de
 * durée : on touche lentement quand on prie sans regarder.
 * @returns `1` avance, `-1` recule, `null` : ni l'un ni l'autre.
 */
export function readPageGesture(start: TouchPoint, end: TouchPoint): 1 | -1 | null {
  const [x, y] = [end.x - start.x, end.y - start.y];
  if (Math.hypot(x, y) <= TAP_SLOP) return 1;
  if (Math.abs(x) < SWIPE_DISTANCE || Math.abs(x) < 2 * Math.abs(y)) return null;
  return x > 0 ? -1 : 1;
}

/** Un doigt qui part de côté : au-delà de cette distance, en dp, la page ne défile plus sous lui. */
const SIDEWAYS_START = 10;

/** Vrai si le doigt part de côté plutôt que vers le haut ou le bas. */
export function isSideways(start: TouchPoint, now: TouchPoint): boolean {
  const [x, y] = [Math.abs(now.x - start.x), Math.abs(now.y - start.y)];
  return x >= SIDEWAYS_START && x > 1.5 * y;
}

/** Vrai si une touche suit la précédente de trop près : un doigt qui rebondit ne saute pas un grain. */
export const isBounce = (previous: number | null, now: number): boolean =>
  previous !== null && now - previous >= 0 && now - previous < BOUNCE_MS;
