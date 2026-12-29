/**
 * Rayons tracés par calcul, à la place réservée à la gravure de l'accueil. Ils ne représentent rien et
 * ne viennent d'aucune image. À retirer quand le propriétaire aura choisi la gravure.
 */

const [WIDTH, HEIGHT, RAY_COUNT] = [300, 450, 360];
/** Ovale laissé vide au centre, pour la légende. */
const [OVAL_X, OVAL_Y] = [88, 122];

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

/** Tracé SVG des rayons (attribut `d`). */
export function drawRays(): string {
  const next = createFixedSequence();
  const rays = Array.from({ length: RAY_COUNT }, (_, index) => {
    const angle = (index / RAY_COUNT) * 2 * Math.PI;
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    const beam = 0.5 + 0.5 * Math.cos(angle * 16);
    const start = 1 / Math.hypot(dx / OVAL_X, dy / OVAL_Y) + 2 + 46 * beam * (0.55 + 0.45 * next());
    const end = Math.min(WIDTH / 2 / Math.abs(dx), HEIGHT / 2 / Math.abs(dy));
    const halfWidth = 0.16 + 0.42 * (1 - beam);
    const point = (distance: number, side: number) =>
      `${(WIDTH / 2 + dx * distance - dy * side).toFixed(1)} ${(HEIGHT / 2 + dy * distance + dx * side).toFixed(1)}`;
    return `M${point(start, 0)}L${point(end, halfWidth)}L${point(end, -halfWidth)}Z`;
  });
  return rays.join('');
}
