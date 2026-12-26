/** Mesures propres à l'office : les colonnes de la grille des heures, selon la place. Pur. */
import { OFFICE_HOURS } from '@vigilia/liturgy-engine';
import type { ScreenShape } from '../../layout/screen-shape.ts';
import { SPACE } from '../../theme/tokens.ts';
import { resolveTypeSize } from '../../theme/typography.ts';
import { measureTitleWord } from '../../ui/title-size.ts';
import { nameHour } from './hours.ts';

/** Mot posé sous l'heure du moment. */
export const NOW_WORD = 'maintenant';

/** Colonnes possibles, de la plus serrée à la plus large. */
const COLUMN_COUNTS = [4, 2, 1] as const;
export type HourColumnCount = (typeof COLUMN_COUNTS)[number];

/** Corps des noms d'heures, et du mot dessous. */
export const HOUR_NAME_TYPE = 'label';
export const NOW_TYPE = 'tab';
/** Blanc entre deux cases. */
export const GRID_GAP = SPACE[2];

/** Largeur en corps, dans la graisse la plus large des deux employées. */
const measureWord = (word: string): number => measureTitleWord(word, 'part');
const WIDEST_NAME = Math.max(...OFFICE_HOURS.map((hour) => measureWord(nameHour(hour))));
const NOW_WIDTH = measureWord(NOW_WORD);

/** Largeur d'une case, en dp. */
export const computeCellWidth = (gridWidth: number, count: HourColumnCount): number =>
  (gridWidth - GRID_GAP * (count - 1)) / count;

/**
 * Quatre heures par ligne, comme la maquette ; deux, puis une, si un mot n'y tient pas. Aucun mot n'est coupé.
 * @param gridWidth Largeur de la grille, en dp.
 * @param density Pixels par dp : Android dessine le texte au pixel du dessus, et peut ôter un pixel à la case.
 */
export function countHourColumns(
  shape: Pick<ScreenShape, 'fontScale' | 'width'>,
  gridWidth: number,
  density: number,
): HourColumnCount {
  const measure = (width: number, type: typeof HOUR_NAME_TYPE | typeof NOW_TYPE) => {
    const { fontSize } = resolveTypeSize(type, shape.fontScale, shape.width);
    return (width * Math.ceil(fontSize * density) + 1) / density;
  };
  const room = Math.max(measure(WIDEST_NAME, HOUR_NAME_TYPE), measure(NOW_WIDTH, NOW_TYPE));
  return COLUMN_COUNTS.find((count) => computeCellWidth(gridWidth, count) >= room) ?? 1;
}
