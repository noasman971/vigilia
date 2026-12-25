/** Mesures propres à l'office : les colonnes de la grille des heures, selon la place. Pur. */
import { OFFICE_HOURS } from '@vigilia/liturgy-engine';
import type { ScreenShape } from '../../layout/screen-shape.ts';
import { FACES } from '../../prayer-text/font-metrics.generated.ts';
import { measureText } from '../../prayer-text/line-breaker.ts';
import { SPACE } from '../../theme/tokens.ts';
import { resolveTypeSize } from '../../theme/typography.ts';
import { nameHour } from './hours.ts';

/**
 * Mot posé sous l'heure du moment. Un peu plus large que les noms, il déborde de sa case, de chaque côté : ses voisines
 * n'ont rien à cette hauteur.
 */
export const NOW_WORD = 'maintenant';
export const NOW_OVERHANG = SPACE[1];

/** Colonnes possibles, de la plus serrée à la plus large. */
const COLUMN_COUNTS = [4, 2, 1] as const;
export type HourColumnCount = (typeof COLUMN_COUNTS)[number];

/** Corps des noms d'heures : à `ui`, quatre colonnes ne tiendraient sur aucun téléphone courant. */
export const HOUR_NAME_TYPE = 'small';

const BOLD = { text: '', face: 'semiBold' } as const;

/** Nom le plus large, en corps du texte ; celui de l'heure montrée est en gras. */
const WIDEST_NAME = Math.max(...OFFICE_HOURS.map((hour) => measureText(nameHour(hour), BOLD, FACES)));

/**
 * Quatre heures par ligne, comme la maquette ; deux, puis une, si un nom n'y tient pas. Aucun mot n'est coupé.
 * @param columnWidth Largeur de la colonne de lecture, en dp.
 * @param density Pixels par dp : Android dessine le texte au pixel du dessus, et peut ôter un pixel à la colonne.
 */
export function countHourColumns(
  shape: Pick<ScreenShape, 'fontScale' | 'width'>,
  columnWidth: number,
  density: number,
): HourColumnCount {
  const { fontSize } = resolveTypeSize(HOUR_NAME_TYPE, shape.fontScale, shape.width);
  const room = (WIDEST_NAME * Math.ceil(fontSize * density) + 1) / density;
  return COLUMN_COUNTS.find((count) => columnWidth / count >= room) ?? 1;
}
