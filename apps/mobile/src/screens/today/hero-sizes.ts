/** Mesures du haut de l'accueil. Pur : un test confronte la colonne du titre à chaque titre de 2020 à 2050. */
import type { ScreenShape } from '../../layout/screen-shape.ts';
import { SPACE } from '../../theme/tokens.ts';

/** Marge des mots posés sur la couleur du jour. */
export const HERO_PADDING = SPACE[5];

/** Largeur qu'a le titre du jour, en dp. */
export const resolveHeroColumn = ({ width }: Pick<ScreenShape, 'width'>): number => width - 2 * HERO_PADDING;
