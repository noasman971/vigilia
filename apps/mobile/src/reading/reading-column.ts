/**
 * Colonne d'une page de lecture : marges, fil et lampe. Le couloir du fil est du côté du pouce ; les signes
 * rouges (℣, ℟) pendent toujours à gauche du texte. Mesures de la maquette C (`fusion.css`).
 */
import type { ScreenShape } from '../layout/screen-shape.ts';
import type { NearbyInk } from '../light/lamp-color.ts';
import { resolvePrayerSize } from '../prayer-text/prayer-size.ts';
import type { AppSettings } from '../preferences/settings.ts';
import { SPACE } from '../theme/tokens.ts';

export type ReadingColumn = {
  readonly paddingLeft: number;
  readonly paddingRight: number;
  /** Largeur du texte. */
  readonly columnWidth: number;
  /** Place des signes, à gauche du texte. */
  readonly marginIn: number;
  /** Abscisse du fil, depuis le même bord que `paddingLeft`. */
  readonly threadX: number;
  readonly haloRadius: number;
  readonly lampSize: number;
  /** Distances de la lampe au texte. */
  readonly nearbyInk: NearbyInk;
};

type ColumnSettings = Pick<AppSettings, 'hand' | 'language' | 'prayerSize'>;
type Margins = { readonly left: number; readonly right: number };

/** Ligne la plus longue, en lettres (`em`) : au-delà, l'œil perd la ligne suivante. */
const LONGEST_LINE = 30;
/** Fenêtre plus étroite que les téléphones courants. */
const SMALL_PHONE_WIDTH = 375;
/** Le plus large des signes pendus en marge (« Ant. »), en `em`, et le blanc qui le suit. */
const WIDEST_SIGN = 1.41;
const SIGN_GAP = SPACE[2];

/** Sur tablette, latin et français sont côte à côte : ils prennent toute la largeur. */
const isFacing = (shape: ScreenShape, { language }: ColumnSettings) => shape.isTablet && language === 'both';

function selectMargins(shape: ScreenShape, settings: ColumnSettings): Margins {
  if (isFacing(shape, settings)) return { left: 88, right: 64 };
  if (shape.isWide) return { left: 104, right: 88 };
  const hasSignsInMargin = shape.prayerScale === 'normal';
  if (settings.hand === 'left') return hasSignsInMargin ? { left: 46, right: 38 } : { left: 20, right: 30 };
  if (!hasSignsInMargin) return { left: 30, right: 20 };
  return shape.width < SMALL_PHONE_WIDTH ? { left: 52, right: 18 } : { left: 60, right: 24 };
}

/** Place du fil depuis son bord, rayon de la lueur, pastille. */
function selectLamp(shape: ScreenShape) {
  if (shape.isWide) return { fromEdge: 40, haloRadius: 220, lampSize: 16 };
  if (shape.hasSmallMargins) return { fromEdge: 9, haloRadius: 96, lampSize: 12 };
  return { fromEdge: 13, haloRadius: 114, lampSize: 12 };
}

/** Colonne de lecture pour un écran et des réglages. */
export function describeReadingColumn(shape: ScreenShape, settings: ColumnSettings): ReadingColumn {
  const { left, right } = selectMargins(shape, settings);
  const { fromEdge, haloRadius, lampSize } = selectLamp(shape);
  const size = resolvePrayerSize(shape, settings.prayerSize);
  const room = shape.width - left - right;
  const columnWidth = isFacing(shape, settings) ? room : Math.min(room, size * LONGEST_LINE);
  const side = (room - columnWidth) / 2;
  const isLeftHand = settings.hand === 'left';
  const toText = side + (isLeftHand ? right : left) - fromEdge;
  // Même règle que `PrayerMetrics.hasMarginSigns` ; de la main gauche, la lampe est de l'autre côté.
  const hasSignsByLamp = !isLeftHand && (shape.isTablet || shape.prayerScale === 'normal');
  return {
    paddingLeft: left + side,
    paddingRight: right + side,
    columnWidth,
    marginIn: left,
    threadX: isLeftHand ? shape.width - fromEdge : fromEdge,
    haloRadius,
    lampSize,
    nearbyInk: {
      rubric: hasSignsByLamp ? Math.max(0, toText - SIGN_GAP - size * WIDEST_SIGN) : toText,
      inkSoft: toText,
    },
  };
}

/**
 * La même colonne, comptée depuis les bords du téléphone et non depuis la place utile : couché, la lumière passe
 * sous l'encoche, le texte non.
 */
export function widenColumn(column: ReadingColumn, { left, right }: Margins): ReadingColumn {
  return {
    ...column,
    paddingLeft: column.paddingLeft + left,
    paddingRight: column.paddingRight + right,
    threadX: column.threadX + left,
  };
}
