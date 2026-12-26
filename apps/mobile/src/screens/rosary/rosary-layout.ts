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
  /** Largeur de la méditation, sous la gravure ou à côté d'elle. */
  readonly meditationWidth: number;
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
/** Gravure : plus basse au-dessus d'une méditation, dont les premières lignes se voient sans défiler. */
const PICTURE = {
  alone: { ratio: 390 / 360, heightShare: 0.72 },
  aboveText: { ratio: 390 / 260, heightShare: 0.5 },
  landscapeShare: 0.42,
  /** Largeur sur hauteur, au plus : une tablette couchée ne garderait qu'une bande de la gravure. */
  flattest: 1.75,
} as const;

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

/** Ce que la page montre. */
export type RosaryPageContent = {
  /** Faux : le texte des prières est masqué. */
  readonly hasText: boolean;
  /** Faux dans le thème « Église », sans image. */
  readonly hasPicture: boolean;
  readonly hasMeditation: boolean;
};

/**
 * Mesures pour une forme d'écran.
 * @param zoneHeight Place entre l'en-tête et les boutons, mesurée à l'écran.
 */
export function describeRosaryLayout(
  shape: ScreenShape,
  zoneHeight: number,
  { hasText, hasPicture, hasMeditation }: RosaryPageContent,
): RosaryLayout {
  const picture = hasMeditation ? PICTURE.aboveText : PICTURE.alone;
  const isLandscape = shape.height < LANDSCAPE_HEIGHT;
  const ringHeight = measureRingHeight(shape, zoneHeight, hasText, isLandscape);
  const beside = isLandscape ? measureRingWidth(ringHeight) + SPACE[5] : 0;
  const pictureHeight = Math.max(
    1,
    isLandscape ? zoneHeight : Math.min(shape.width / picture.ratio, zoneHeight * picture.heightShare),
  );
  const pictureWidth = Math.min(
    isLandscape ? shape.width * PICTURE.landscapeShare : shape.width,
    pictureHeight * PICTURE.flattest,
  );
  const besidePicture = isLandscape && hasPicture ? pictureWidth : 0;
  const measureColumn = (taken: number) => Math.min(LARGEST_COLUMN, shape.width - taken - 2 * SPACE[5]);
  return {
    isLandscape,
    ringHeight,
    columnWidth: measureColumn(beside),
    meditationWidth: measureColumn(besidePicture),
    pictureWidth,
    pictureRatio: pictureWidth / pictureHeight,
  };
}
