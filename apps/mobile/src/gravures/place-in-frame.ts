/** Place d'une gravure qui remplit son cadre sans se déformer. Pur. */

/** Point d'une image et de son cadre, en pour cent de la largeur et de la hauteur. */
export type FramePoint = readonly [x: number, y: number];

type Percent = `${number}%`;

export type ImagePlace = {
  readonly left: Percent;
  readonly top: Percent;
  readonly width: Percent;
  readonly height: Percent;
};

const percent = (share: number): Percent => `${share * 100}%`;

/**
 * Comme `background-size: cover` et `background-position`.
 * @param imageRatio Largeur sur hauteur de l'image.
 * @param frameRatio Largeur sur hauteur du cadre.
 */
export function placeInFrame(imageRatio: number, frameRatio: number, [x, y]: FramePoint): ImagePlace {
  const width = Math.max(1, imageRatio / frameRatio);
  const height = Math.max(1, frameRatio / imageRatio);
  return {
    left: percent(((1 - width) * x) / 100),
    top: percent(((1 - height) * y) / 100),
    width: percent(width),
    height: percent(height),
  };
}
