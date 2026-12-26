/** Mesures de l'écran du chapelet selon la place : le dessin, la gravure, la colonne du texte. Pur. */
import type { ScreenShape } from '../../layout/screen-shape.ts';
import { SPACE } from '../../theme/tokens.ts';
import { RING_VIEW } from './rosary-ring.ts';

export type RosaryLayout = {
  /** Écran couché : le dessin à gauche, les mots à droite. */
  readonly isLandscape: boolean;
  /** Hauteur du chapelet dessiné, en dp. */
  readonly ringHeight: number;
  /** Largeur du texte prié. */
  readonly columnWidth: number;
  /** Gravure du mystère : sa largeur, et sa largeur sur sa hauteur. */
  readonly pictureWidth: number;
  readonly pictureRatio: number;
};

const LANDSCAPE_HEIGHT = 480;
/** Dessin de la maquette : 317 dp de haut sur un téléphone. Texte masqué, il grandit : le compte se lit de loin. */
const RING_HEIGHT = { least: 170, phone: 317, tablet: 440, hiddenTextRatio: 1.45 } as const;
/** Part de la zone que le dessin prend au plus : le nom de la prière et ses premières lignes se voient sans défiler. */
const RING_SHARE = { text: 0.52, hiddenText: 0.74 } as const;
const LARGEST_COLUMN = 560;
const PICTURE = { ratio: 390 / 260, heightShare: 0.62, landscapeShare: 0.45 } as const;

/** Largeur du dessin, pour sa hauteur. */
export const measureRingWidth = (ringHeight: number): number =>
  (ringHeight * RING_VIEW.width) / RING_VIEW.height;

function measureRingHeight(shape: ScreenShape, zoneHeight: number, hasText: boolean, isLandscape: boolean) {
  if (isLandscape) return Math.max(RING_HEIGHT.least, zoneHeight - SPACE[4]);
  const wanted =
    (shape.isTablet ? RING_HEIGHT.tablet : RING_HEIGHT.phone) * (hasText ? 1 : RING_HEIGHT.hiddenTextRatio);
  const room = zoneHeight * (hasText ? RING_SHARE.text : RING_SHARE.hiddenText);
  return Math.max(RING_HEIGHT.least, Math.min(wanted, room));
}

/**
 * Mesures pour une forme d'écran.
 * @param zoneHeight Place entre l'en-tête et les boutons, mesurée à l'écran.
 * @param hasText Faux : le texte de la prière est masqué.
 */
export function describeRosaryLayout(shape: ScreenShape, zoneHeight: number, hasText: boolean): RosaryLayout {
  const isLandscape = shape.height < LANDSCAPE_HEIGHT;
  const ringHeight = measureRingHeight(shape, zoneHeight, hasText, isLandscape);
  const beside = isLandscape ? measureRingWidth(ringHeight) + SPACE[5] : 0;
  const pictureWidth = isLandscape ? shape.width * PICTURE.landscapeShare : shape.width;
  const pictureHeight = isLandscape
    ? zoneHeight
    : Math.min(shape.width / PICTURE.ratio, zoneHeight * PICTURE.heightShare);
  return {
    isLandscape,
    ringHeight,
    columnWidth: Math.min(LARGEST_COLUMN, shape.width - beside - 2 * SPACE[5]),
    pictureWidth,
    pictureRatio: pictureWidth / Math.max(1, pictureHeight),
  };
}
