/** Suite de la page pendant l'écoute : où défiler pour que la phrase lue reste sous les yeux. Pur. */

export type PageView = {
  /** Haut de la partie qui défile, et sa hauteur, à l'écran. */
  readonly top: number;
  readonly height: number;
  /** Où en est le défilement. */
  readonly offset: number;
};

/** Part de l'écran où la phrase peut rester sans que la page bouge, et place où elle revient. */
const COMFORT = { from: 0.06, to: 0.62, back: 0.22 } as const;

/** @param y Haut de la phrase, à l'écran. @returns Défilement à demander ; `null` : la phrase se voit déjà bien. */
export function findFollowOffset({ top, height, offset }: PageView, y: number): number | null {
  if (height <= 0) return null;
  const place = (y - top) / height;
  if (place >= COMFORT.from && place <= COMFORT.to) return null;
  const wanted = Math.max(0, offset + y - top - COMFORT.back * height);
  return Math.abs(wanted - offset) < 1 ? null : wanted;
}
