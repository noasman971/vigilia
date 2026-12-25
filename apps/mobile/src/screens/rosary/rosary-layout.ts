/**
 * Mesures de l'écran du chapelet selon la place : marges du texte, tailles, barre du bas (maquette C,
 * `missel.css` et `fusion.css`). Pur.
 */
import type { ScreenShape } from '../../layout/screen-shape.ts';
import { SPACE, TARGET } from '../../theme/tokens.ts';
import { TYPE } from '../../theme/typography.ts';
import { ICON_GRID } from '../../ui/icon-shapes.ts';
import { selectRingInset } from './rosary-ring.ts';

export type RosaryLayout = {
  /**
   * `portrait` : titre, prière, compte. `largeText` : le compte d'abord, il doit se voir sans défiler.
   * `landscape` : titre et compte sur une ligne, la prière dessous.
   */
  readonly arrangement: 'portrait' | 'largeText' | 'landscape';
  /** Marges entre le bord de la zone et le texte : les grains y tiennent. */
  readonly inset: { readonly x: number; readonly y: number };
  /** Agrandissement du texte prié. */
  readonly sizeRatio: number;
  /** Blanc au-dessus et au-dessous de la prière. */
  readonly prayerPadding: number;
  /** Blanc au-dessus de « Touchez la page pour avancer. ». */
  readonly hintGap: number;
  /** Taille du rang de l'*Ave*, en dp, réglage du téléphone compris. */
  readonly countSize: number;
  /** La même, quand le texte de la prière est masqué. */
  readonly hiddenTextCountSize: number;
  /** Hauteur d'une rangée de la barre, au moins. */
  readonly barHeight: number;
  /** Vrai : « Mystères » et « Aa » passent au-dessus de « Précédent » et « Suivant ». */
  readonly hasTwoBarRows: boolean;
  /** Faux : la flèche de « Suivant » laisse sa place aux mots. */
  readonly hasArrow: boolean;
  readonly barPadding: number;
  /** Distance de la lampe au texte le plus proche, en dp : la lueur baisse s'il le faut pour qu'il se lise. */
  readonly inkDistance: number;
};

/** Écran couché : le texte prend toute la largeur. */
const LANDSCAPE_HEIGHT = 480;
/** Écran bas : la prière grandit moins. */
const LOW_HEIGHT = 700;
const SMALL_PHONE_WIDTH = 375;
/** À partir de ce réglage du téléphone, le compte passe devant. */
const LARGE_TEXT_SCALE = 1.5;
/** Mots de la barre mesurés dans EB Garamond, en part du corps ; « Terminer » est plus long que « Suivant ». */
const BAR_WORDS_EM = { previous: 3.94, mysteries: 3.53, next: 3.11, finish: 3.91 } as const;
/** Largeur de « Aa » (`ui/aa-mark.tsx`), en dp à 100 %. */
const AA_WIDTH = 26.1;
const BAR_PADDING = { roomy: SPACE[3], tight: SPACE[2] } as const;

const INSETS = {
  landscape: { x: 46, y: 32 },
  small: { x: 38, y: 34 },
  phone: { x: 42, y: 38 },
} as const;
const TABLET = { insetY: 72, leastInsetX: 120, halfColumn: 260 } as const;

/** La tablette agrandit déjà le texte de 15 % (`resolvePrayerSize`) ; ici, le reste de la maquette. */
const SIZE_RATIO = { tablet: 1.45, phone: 1.2, low: 1.05, landscape: 1 } as const;
/** Couché, la hauteur manque : l'*Ave* en trois lignes et « Touchez la page… » doivent tenir sans défiler. */
const PRAYER_PADDING = { landscape: SPACE[2], other: SPACE[3] } as const;
const HINT_GAP = { landscape: 0, other: SPACE[1] } as const;
const BAR_HEIGHT = { phone: 72, low: 60, landscape: 52, twoRows: 52 } as const;
const COUNT_SIZE = { portrait: TYPE.count.size, landscape: 30 } as const;
/** Texte masqué : le rang se lit de loin. */
const HIDDEN_TEXT_COUNT = {
  largest: 200,
  widthShare: 0.46,
  heightShare: { portrait: 0.3, landscape: 0.2 },
} as const;

function selectInset(shape: ScreenShape, isLandscape: boolean): RosaryLayout['inset'] {
  if (shape.isTablet) {
    return { x: Math.max(TABLET.leastInsetX, shape.width / 2 - TABLET.halfColumn), y: TABLET.insetY };
  }
  if (isLandscape) return INSETS.landscape;
  return shape.width < SMALL_PHONE_WIDTH ? INSETS.small : INSETS.phone;
}

function selectSizeRatio(shape: ScreenShape, isLandscape: boolean): number {
  if (shape.isTablet) return SIZE_RATIO.tablet;
  if (isLandscape) return SIZE_RATIO.landscape;
  return shape.height <= LOW_HEIGHT ? SIZE_RATIO.low : SIZE_RATIO.phone;
}

/** Largeur sous laquelle un mot de la barre serait coupé, sur une seule rangée. */
function measureLeastBar({ fontScale }: ScreenShape, padding: number, hasArrow: boolean): number {
  const { previous, mysteries, next, finish } = BAR_WORDS_EM;
  const aa = Math.max(TARGET.normal, AA_WIDTH * fontScale + 2 * padding);
  const arrow = hasArrow ? SPACE[2] + ICON_GRID * fontScale : 0;
  const words = (previous + mysteries) * TYPE.ui.size * fontScale;
  const last = Math.max(finish * TYPE.lead.size * fontScale, next * TYPE.lead.size * fontScale + arrow);
  return words + last + aa + 6 * padding;
}

function describeBar(shape: ScreenShape, isLandscape: boolean) {
  const hasArrow = shape.width >= measureLeastBar(shape, BAR_PADDING.roomy, true);
  const barPadding = hasArrow ? BAR_PADDING.roomy : BAR_PADDING.tight;
  const hasTwoBarRows = shape.width < measureLeastBar(shape, barPadding, hasArrow);
  return {
    hasArrow,
    barPadding,
    hasTwoBarRows,
    barHeight: selectBarHeight(shape, hasTwoBarRows, isLandscape),
  };
}

function selectBarHeight(shape: ScreenShape, hasTwoRows: boolean, isLandscape: boolean): number {
  if (hasTwoRows) return BAR_HEIGHT.twoRows;
  if (isLandscape) return BAR_HEIGHT.landscape;
  return shape.height <= LOW_HEIGHT ? BAR_HEIGHT.low : BAR_HEIGHT.phone;
}

/** Mesures pour une forme d'écran. */
export function describeRosaryLayout(shape: ScreenShape): RosaryLayout {
  const isLandscape = shape.height < LANDSCAPE_HEIGHT;
  const hasLargeText = shape.fontScale >= LARGE_TEXT_SCALE;
  const inset = selectInset(shape, isLandscape);
  const countSize = isLandscape ? COUNT_SIZE.landscape : COUNT_SIZE.portrait;
  const { largest, widthShare, heightShare } = HIDDEN_TEXT_COUNT;
  const hiddenTextShare = heightShare[isLandscape ? 'landscape' : 'portrait'];
  return {
    arrangement: isLandscape ? 'landscape' : hasLargeText ? 'largeText' : 'portrait',
    inset,
    sizeRatio: selectSizeRatio(shape, isLandscape),
    prayerPadding: PRAYER_PADDING[isLandscape ? 'landscape' : 'other'],
    hintGap: HINT_GAP[isLandscape ? 'landscape' : 'other'],
    countSize: Math.min(countSize * shape.fontScale, shape.width * TYPE.count.widthShare),
    hiddenTextCountSize: Math.min(largest, shape.width * widthShare, shape.height * hiddenTextShare),
    ...describeBar(shape, isLandscape),
    inkDistance: Math.min(inset.x, inset.y) - selectRingInset(shape.isTablet),
  };
}
