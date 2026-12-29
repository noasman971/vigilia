/** Curseur de la taille du texte : du doigt au cran. Pur. */

/**
 * Cran le plus proche du doigt.
 * @param x Place du doigt sur la course, en dp ; hors de la course, le bout le plus proche.
 * @param travel Longueur de la course, en dp.
 * @param count Nombre de crans.
 */
export function findStop(x: number, travel: number, count: number): number {
  const share = travel <= 0 ? 0 : Math.min(1, Math.max(0, x / travel));
  return Math.round(share * (count - 1));
}
