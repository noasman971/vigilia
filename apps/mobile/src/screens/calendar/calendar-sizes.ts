/**
 * Mesures propres au calendrier (maquette C), en dp à 100 %, et ce qu'elles deviennent quand le texte du
 * téléphone grandit. Pur.
 */
import type { ScreenShape } from '../../layout/screen-shape.ts';
import { SPACE } from '../../theme/tokens.ts';
import { TYPE } from '../../theme/typography.ts';

type Shape = Pick<ScreenShape, 'width' | 'height' | 'fontScale' | 'isTablet'>;

const MONTH_TITLE = { phone: 42, widthShare: 0.115, tablet: 56, largestTabletScale: 1.6 } as const;
const ROW_NUMBER = { size: 30, largestScale: 1.5 } as const;
const CELL_NUMBER = { size: 23, largestScale: 1.2 } as const;
/** Nom de la couleur dans une case : jamais sous la plus petite taille de l'app, même s'il déborde un peu. */
const CELL_COLOR_WIDTH_SHARE = 0.05;
/** Colonne du numéro et place de la pastille d'une ligne, en lettres (`em`) du texte de l'interface. */
const ROW_NUMBER_COLUMN_EM = 2.35;
const ROW_DOT_TOP_EM = 0.42;
const YEAR_BUTTON_EM = 7.5;

/** Espace entre deux boutons de mois. */
export const YEAR_GAP = SPACE[1];

/** Titre du mois : « Septembre » tient à côté des deux flèches, et un téléphone couché ne l'agrandit pas. */
export function computeMonthTitleSize({ width, height, fontScale, isTablet }: Shape): number {
  if (isTablet) return MONTH_TITLE.tablet * Math.min(fontScale, MONTH_TITLE.largestTabletScale);
  return Math.min(MONTH_TITLE.phone * fontScale, Math.min(width, height) * MONTH_TITLE.widthShare);
}

/** Numéro d'un jour de la liste, largeur de sa colonne, et haut de sa pastille. */
export function computeRowSizes({ fontScale }: Shape) {
  const em = TYPE.ui.size * fontScale;
  return {
    numberSize: ROW_NUMBER.size * Math.min(fontScale, ROW_NUMBER.largestScale),
    numberColumn: ROW_NUMBER_COLUMN_EM * em,
    dotTop: SPACE[3] + ROW_DOT_TOP_EM * em,
  };
}

/** Numéro et nom de la couleur dans une case du mois. */
export function computeCellSizes({ width, fontScale }: Shape) {
  const smallest = TYPE.small.size;
  return {
    numberSize: CELL_NUMBER.size * Math.min(fontScale, CELL_NUMBER.largestScale),
    colorSize: Math.max(smallest, Math.min(smallest * fontScale, width * CELL_COLOR_WIDTH_SHARE)),
  };
}

/** Largeur d'un bouton de mois : autant de colonnes que la place en permet, au moins une. */
export function computeYearButtonWidth({ width, fontScale }: Shape, rail: number): number {
  const room = width - rail;
  const smallest = YEAR_BUTTON_EM * TYPE.ui.size * fontScale;
  const columns = Math.max(1, Math.floor((room + YEAR_GAP) / (smallest + YEAR_GAP)));
  return Math.floor((room - (columns - 1) * YEAR_GAP) / columns);
}
