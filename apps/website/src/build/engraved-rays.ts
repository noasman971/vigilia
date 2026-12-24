/**
 * Rayons tracés par calcul, à la place réservée à la gravure de l'accueil. Ils ne représentent rien et
 * ne viennent d'aucune image. À retirer quand le propriétaire aura choisi la gravure.
 */

const [WIDTH, HEIGHT, RAY_COUNT] = [640, 470, 240];
/** Demi-cercle posé sur le bas, laissé vide pour la légende, et ovale que touchent les plus grands rayons. */
const INNER_RADIUS = 160;
const [OVAL_X, OVAL_Y] = [318, 462];

/** Suite de nombres entre 0 et 1, toujours la même : la page ne change pas d'une construction à l'autre. */
function createFixedSequence(): () => number {
  let state = 7;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Taille de la vue du dessin, pour `viewBox`. */
export const RAYS_VIEW_BOX = `0 0 ${WIDTH} ${HEIGHT}`;

/** Tracé SVG des rayons (attribut `d`) : un demi-soleil, fait de seize faisceaux. */
export function drawRays(): string {
  const next = createFixedSequence();
  const rays = Array.from({ length: RAY_COUNT + 1 }, (_, index) => {
    const angle = (index / RAY_COUNT) * Math.PI;
    const [dx, dy] = [Math.cos(angle), -Math.sin(angle)];
    const beam = 0.5 + 0.5 * Math.cos(angle * 32);
    const start = INNER_RADIUS + 10 * next();
    const reach = 1 / Math.hypot(dx / OVAL_X, dy / OVAL_Y);
    const end = INNER_RADIUS + (reach - INNER_RADIUS) * (0.42 + 0.5 * beam + 0.08 * next());
    const halfWidth = 0.5 + 0.7 * beam;
    const point = (distance: number, side: number) =>
      `${(WIDTH / 2 + dx * distance - dy * side).toFixed(1)} ${(HEIGHT + dy * distance + dx * side).toFixed(1)}`;
    return `M${point(start, halfWidth)}L${point(end, 0)}L${point(start, -halfWidth)}Z`;
  });
  return rays.join('');
}
