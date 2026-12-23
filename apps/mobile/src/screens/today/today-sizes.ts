/** Mesures propres à Aujourd'hui (maquette C) : titres, blocs et marges selon la place. */
import { selectScreenMargins, type ScreenShape } from '../../layout/screen-shape.ts';
import { NARROW_LAMP_X } from '../../light/lamp-color.ts';
import { FACES } from '../../prayer-text/font-metrics.generated.ts';
import { measureText } from '../../prayer-text/line-breaker.ts';
import { SPACE, TARGET } from '../../theme/tokens.ts';
import { resolveTypeSize, type TypeSize } from '../../theme/typography.ts';
import { resolveTitleSize, type TitleFit, type TitleStyle } from '../../ui/title-size.ts';

type Shape = Pick<ScreenShape, 'width' | 'height' | 'fontScale' | 'isTablet' | 'isVeryNarrow'>;

/** Écran bas : tout doit se toucher sans défiler, les titres et les blocs rapetissent. */
const LOW_HEIGHT = 700;
/** Petit téléphone : la page de titre serre ses marges. */
const SMALL_WIDTH = 375;

const ORDINARY_TITLE = {
  low: { size: 38, widthShare: 0.14, leading: 1.02 },
  tablet: { size: 82, widthShare: 0.12, leading: 1.02 },
} as const satisfies Record<string, TypeSize>;

const FEAST_TITLE = {
  normal: { size: 36, widthShare: 0.125, leading: 1.1 },
  low: { size: 30, widthShare: 0.11, leading: 1.1 },
} as const satisfies Record<string, TypeSize>;

/** Hauteurs au moins, en dp. La messe prend plus de place sur un grand écran. */
const MASS_HEIGHT = { low: 104, normal: 132, tablet: 176, screenShare: 0.21 } as const;
const ACTION_HEIGHT = { low: 76, normal: 92, tablet: 176 } as const;

const DATE_GAP = { screenShare: 0.05, least: SPACE[2], most: SPACE[12] } as const;

export const isLowScreen = (shape: Pick<ScreenShape, 'height'>): boolean => shape.height <= LOW_HEIGHT;

/** Titre à poser et densité de l'écran ; la colonne se déduit de l'écran. */
type TitleOnScreen = Omit<TitleFit, 'columnWidth'>;

/** Largeur du texte d'un jour ordinaire, entre le couloir du fil et l'autre marge. */
export function resolveOrdinaryColumn(shape: ScreenShape): number {
  const { rail, margin } = selectScreenMargins(shape);
  return shape.width - rail - 2 * margin;
}

/** Titre d'un jour ordinaire. Sur un téléphone de taille courante : la taille `day` de l'interface. */
export function resolveOrdinaryTitle(shape: ScreenShape, title: TitleOnScreen): TitleStyle {
  const size = shape.isTablet ? ORDINARY_TITLE.tablet : isLowScreen(shape) ? ORDINARY_TITLE.low : undefined;
  return resolveTitleSize('day', shape, { ...title, columnWidth: resolveOrdinaryColumn(shape) }, size);
}

/** Titre d'un dimanche ou d'une fête. */
export function resolveFeastTitle(shape: Shape, title: TitleOnScreen): TitleStyle {
  const size = isLowScreen(shape) ? FEAST_TITLE.low : FEAST_TITLE.normal;
  return resolveTitleSize('part', shape, { ...title, columnWidth: resolveFeastColumn(shape) }, size);
}

/** Hauteurs des blocs d'un jour ordinaire. */
export function resolveActionHeights(shape: Shape): { readonly mass: number; readonly other: number } {
  if (shape.isTablet) return { mass: MASS_HEIGHT.tablet, other: ACTION_HEIGHT.tablet };
  if (shape.isVeryNarrow) return { mass: ACTION_HEIGHT.low, other: ACTION_HEIGHT.low };
  if (isLowScreen(shape)) return { mass: MASS_HEIGHT.low, other: ACTION_HEIGHT.low };
  const mass = Math.max(MASS_HEIGHT.normal, shape.height * MASS_HEIGHT.screenShare);
  return { mass, other: ACTION_HEIGHT.normal };
}

/** Blanc au-dessus de la date, un jour ordinaire. */
export function resolveDateGap(shape: Shape): number {
  if (shape.isVeryNarrow) return SPACE[4];
  if (isLowScreen(shape)) return 0;
  return Math.min(DATE_GAP.most, Math.max(DATE_GAP.least, shape.height * DATE_GAP.screenShare));
}

/** Marge de la page de titre, de chaque côté. */
export function resolveFeastMargin(shape: Shape): number {
  if (shape.isTablet) return SPACE[24];
  return shape.width < SMALL_WIDTH ? SPACE[6] : SPACE[7];
}

/** Largeur du texte de la page de titre. */
export const FEAST_COLUMN_WIDTH = 640;

export const resolveFeastColumn = (shape: Shape): number =>
  Math.min(FEAST_COLUMN_WIDTH, shape.width - 2 * resolveFeastMargin(shape));

/** Bouton du haut, du côté du fil : le petit texte le plus proche de la lampe d'une fête. */
export const SEARCH_LABEL = 'Rechercher';

/** Le téléphone arrondit le corps au pixel du dessus : le mot peut finir un peu plus loin. */
const LABEL_RESERVE = 1;

/** Distance, en dp, de la lampe d'une fête au bout le plus proche de `SEARCH_LABEL`, à la même hauteur. */
export function measureSearchDistance(shape: Shape & Pick<ScreenShape, 'isNarrow'>): number {
  const { fontSize } = resolveTypeSize('small', shape.fontScale, shape.width);
  const word = measureText(SEARCH_LABEL, { text: SEARCH_LABEL, face: 'medium' }, FACES) * fontSize;
  // Texte serré : la lampe est près d'un bord, et le mot dans l'autre coin, après deux marges (`TopActions`).
  const room = shape.isNarrow
    ? shape.width - NARROW_LAMP_X - 2 * SPACE[3]
    : shape.width / 2 - resolveFeastMargin(shape);
  return room - word - LABEL_RESERVE;
}

/** Hauteur au moins du bouton de la messe, un dimanche ou une fête. */
export const resolveMassButtonHeight = (shape: Shape): number =>
  isLowScreen(shape) ? SPACE[14] : TARGET.large;
