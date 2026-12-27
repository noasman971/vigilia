/** Mesures du texte prié pour un écran et des réglages. Pur : l'écran et la densité viennent en arguments. */
import type { PrayerScale, ScreenShape } from '../layout/screen-shape.ts';
import { LEADINGS, type AppSettings } from '../preferences/settings.ts';
import { SPACE } from '../theme/tokens.ts';

/** Lignes que prend la lettrine du Canon. */
export type CanonCapLines = 3 | 4 | 5;

export type PrayerMetrics = {
  /** Lettre du texte. */
  readonly letter: AppSettings['letter'];
  /** Corps du texte, en dp, posé sur un nombre entier de pixels. */
  readonly size: number;
  /** Interligne du texte, en dp, de même. */
  readonly lineHeight: number;
  /** Largeur de la colonne, au pixel inférieur. */
  readonly width: number;
  /** Place des signes à gauche de la colonne. */
  readonly marginIn: number;
  /** Blanc entre un signe et le texte. */
  readonly signGap: number;
  readonly scale: PrayerScale;
  /** Faux : ℣, « S. » et les numéros passent en tête du texte, faute de marge. */
  readonly hasMarginSigns: boolean;
  readonly canonCapLines: CanonCapLines;
  /** Pixels par dp. */
  readonly density: number;
  /** À ôter d'un corps ou d'un interligne avant de le donner à React Native (`toStyleSize`). */
  readonly styleOffset: number;
};

/** Le mot le plus long de la base, « appropinquáverint », tient encore sur une ligne. */
const LARGEST_SIZE = 0.12;
/** Page large : ni un téléphone, ni un téléphone couché. */
const LARGE_PAGE = { height: 600, sizeRatio: 1.15 } as const;
const SMALL_PHONE = { width: 375, signGap: 6 } as const;
const WIDE_PHONE_WIDTH = 400;

const isLargePage = (shape: ScreenShape) => shape.isTablet && shape.height >= LARGE_PAGE.height;

/** Corps du texte prié en dp : réglage « Aa », réglage du téléphone, page large, plafond de largeur. */
export function resolvePrayerSize(shape: ScreenShape, prayerSize: number): number {
  const size = prayerSize * shape.fontScale * (isLargePage(shape) ? LARGE_PAGE.sizeRatio : 1);
  return Math.min(size, shape.width * LARGEST_SIZE);
}

function selectCanonCapLines(shape: ScreenShape): CanonCapLines {
  if (shape.prayerScale !== 'normal') return 3;
  if (isLargePage(shape)) return 5;
  return shape.width >= WIDE_PHONE_WIDTH ? 4 : 3;
}

/** Lignes d'une lettrine à cette échelle ; en très grand texte, le composant n'en dessine pas. */
export function selectCapLines(lines: 'canon' | 3 | 2, metrics: PrayerMetrics): number {
  if (lines === 'canon') return metrics.canonCapLines;
  return metrics.scale === 'normal' ? lines : 2;
}

export type PrayerMetricsInput = {
  readonly shape: ScreenShape;
  readonly settings: Pick<AppSettings, 'prayerSize' | 'leading'> & Partial<Pick<AppSettings, 'letter'>>;
  /** Facteur de la page sur le corps réglé ; le plafond de largeur reste le même. `1` s'il manque. */
  readonly sizeRatio?: number;
  readonly columnWidth: number;
  readonly marginIn: number;
  readonly density: number;
  /** Android arrondit les corps au pixel supérieur (`TextAttributeProps.kt`), iOS non. */
  readonly roundsSizesUp: boolean;
};

/** Mesures d'une colonne de texte prié. */
export function computePrayerMetrics(input: PrayerMetricsInput): PrayerMetrics {
  const { shape, settings, sizeRatio = 1, columnWidth, marginIn, density, roundsSizesUp } = input;
  const size = resolvePrayerSize(shape, settings.prayerSize * sizeRatio);
  return {
    letter: settings.letter ?? 'garamond',
    size: Math.round(size * density) / density,
    lineHeight: Math.round(size * LEADINGS[settings.leading] * density) / density,
    width: Math.floor(columnWidth * density) / density,
    marginIn,
    signGap: shape.width < SMALL_PHONE.width ? SMALL_PHONE.signGap : SPACE[2],
    scale: shape.prayerScale,
    hasMarginSigns: shape.isTablet,
    canonCapLines: selectCanonCapLines(shape),
    density,
    styleOffset: roundsSizesUp ? 0.25 / density : 0,
  };
}

/**
 * Corps ou interligne à écrire dans un style : le nombre entier de pixels le plus proche. Un quart de pixel
 * en moins sur Android, dont l'arrondi au pixel supérieur rend alors ce nombre, sans piège de virgule.
 */
export const toStyleSize = (dp: number, { density, styleOffset }: PrayerMetrics): number =>
  Math.round(dp * density) / density - styleOffset;
