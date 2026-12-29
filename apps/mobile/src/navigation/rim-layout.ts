/**
 * Hauteurs et partage des barres du bas, calculés et non mesurés : la page de lecture pose ses marges et son fil
 * dès la première image. Le texte des barres suit le réglage du téléphone, d'où des minimums et un calcul.
 */
import type { ScreenShape } from '../layout/screen-shape.ts';
import { SPACE, STROKE, TARGET } from '../theme/tokens.ts';
import { TYPE } from '../theme/typography.ts';
import { describeReadingRow, measureLeastReadingRow, type ReadingRowLayout } from './reading-row-layout.ts';
import { fitFlatRow, measureLeastTabs, RIM_ICON_SIZE } from './tabs.ts';

export type RimLayout = {
  /** Vrai : la barre de lecture et les onglets se partagent une ligne (téléphone couché). */
  readonly isOneLine: boolean;
  /** Largeur des onglets sur cette ligne ; 0 si chaque barre a la sienne. */
  readonly tabsWidth: number;
  /** Vrai : les onglets sur deux rangées. */
  readonly hasTwoTabRows: boolean;
  /** Vrai : l'icône d'un onglet est à côté de son nom si elle y tient, et non au-dessus. */
  readonly hasIconsBeside: boolean;
  readonly tabRowHeight: number;
  /** Barre d'onglets entière, filet compris, sans la marge du système. */
  readonly tabRimHeight: number;
  readonly readingRow: ReadingRowLayout;
  /** Onglets et barre de lecture ensemble, blancs compris, côte à côte ou l'une sur l'autre. */
  readonly readingRimHeight: number;
};

/** Barres pour une forme d'écran. */
export function describeRimLayout(shape: ScreenShape): RimLayout {
  const tabsWidth = shareLine(shape);
  const isOneLine = tabsWidth > 0;
  const readingRow = describeReadingRow(shape, shape.width - tabsWidth, isOneLine);
  const readingHeight = readingRow.gapBelow + readingRow.height + readingRow.gapAbove;
  const tabs = describeTabRows(shape, isOneLine);
  const readingRimHeight = isOneLine
    ? Math.max(tabs.tabRimHeight, readingHeight)
    : tabs.tabRimHeight + readingHeight;
  return { isOneLine, tabsWidth, ...tabs, readingRow, readingRimHeight };
}

/**
 * Largeur des onglets quand les deux barres se partagent la ligne : la moitié, comme la maquette, ou un peu moins
 * si la barre de lecture l'exige. 0 : un nom serait coupé, chaque barre garde sa ligne.
 */
function shareLine(shape: ScreenShape): number {
  if (!shape.isShort) return 0;
  const room = Math.floor(Math.min(shape.width / 2, shape.width - measureLeastReadingRow(shape)));
  return room >= measureLeastTabs(shape) ? room : 0;
}

function describeTabRows(shape: ScreenShape, isOneLine: boolean) {
  const text = TYPE.tab.size * TYPE.tab.leading * shape.fontScale + 2 * SPACE[1];
  const withIconAbove = Math.max(TARGET.large, RIM_ICON_SIZE * shape.fontScale + text);
  const hasTwoTabRows = shape.isNarrow;
  // Couché, en grand texte, deux barres aux icônes hautes prendraient plus de la moitié de l'écran.
  const isTooHigh = shape.isShort && !isOneLine && withIconAbove > TARGET.large;
  const hasIconsBeside = hasTwoTabRows || (isTooHigh && fitFlatRow(shape));
  const tabRowHeight = hasIconsBeside ? Math.max(TARGET.normal, text) : withIconAbove;
  const tabRimHeight = tabRowHeight * (hasTwoTabRows ? 2 : 1) + STROKE.hair;
  return { hasTwoTabRows, hasIconsBeside, tabRowHeight, tabRimHeight };
}
