/** Mesures de l'étagère des livres : combien par rangée, et le corps de leurs titres. Pur. */
import type { ScreenShape } from '../../layout/screen-shape.ts';
import { SPACE, STROKE } from '../../theme/tokens.ts';
import { MIN_FONT_SCALE, TYPE } from '../../theme/typography.ts';
import { resolveTitleSize, type TitleStyle } from '../../ui/title-size.ts';

/** Marge de la page, et blanc entre deux livres. */
export const SHELF_MARGIN = SPACE[4];
export const SHELF_GAP = SPACE[4];

/** Blanc entre le bord du plat et son filet, puis entre le filet et les mots. */
export const LINE = { margin: 7, side: SPACE[1], end: SPACE[2] } as const;
/** Un plat : sa proportion, et ce que son filet et ses blancs prennent de chaque côté, puis en haut et en bas. */
export const BINDING = {
  ratio: 3 / 4.3,
  side: LINE.margin + STROKE.hair + LINE.side,
  end: LINE.margin + STROKE.hair + LINE.end,
} as const;

/** Livres par rangée : trois, comme la maquette, ou deux. */
const COLUMN_COUNTS = [3, 2] as const;
/** Plus petit corps d'un titre, en dp, pour garder trois livres sur un petit téléphone. */
const LEAST_TITLE_SIZE = 10.5;

/** Étagère à dessiner. */
export type Shelf = {
  readonly columns: (typeof COLUMN_COUNTS)[number];
  /** Largeur d'un livre, en dp. */
  readonly bookWidth: number;
  /** Corps des titres, le même pour tous. */
  readonly title: TitleStyle;
};

/**
 * Trois livres par rangée ; deux si un mot d'un titre n'y tient pas à la taille voulue. Aux lettres normales, un petit
 * téléphone (iPhone SE, mini) garde les trois livres de la maquette, avec des titres à peine plus petits. À deux, le titre
 * rapetisse au besoin : aucun mot n'est coupé.
 * @param density Pixels par dp.
 */
export function describeShelf(
  shape: Pick<ScreenShape, 'fontScale' | 'width'>,
  titles: readonly string[],
  density: number,
): Shelf {
  const describe = (columns: Shelf['columns']): Shelf => {
    const room = shape.width - 2 * SHELF_MARGIN - SHELF_GAP * (columns - 1);
    // Un cheveu de moins : la somme des arrondis ferait passer le dernier livre à la ligne.
    const bookWidth = Math.floor((room / columns) * 10) / 10;
    const fit = { title: titles.join(' '), columnWidth: bookWidth - 2 * BINDING.side, density };
    return { columns, bookWidth, title: resolveTitleSize('part', shape, fit, TYPE.tab) };
  };
  const least = shape.fontScale === MIN_FONT_SCALE ? LEAST_TITLE_SIZE : TYPE.tab.size * shape.fontScale;
  const [three, two] = COLUMN_COUNTS;
  const shelf = describe(three);
  return shelf.title.fontSize >= least ? shelf : describe(two);
}
