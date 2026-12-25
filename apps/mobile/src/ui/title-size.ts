/**
 * Taille d'un titre : celle que veut l'écran, ou moins si son mot le plus long n'y tient pas. Pur.
 *
 * Un mot plus large que sa colonne se coupe n'importe où, sans tiret (« Commemorati / one »). Un titre latin
 * rapetisse donc jusqu'à ce que son mot le plus long tienne ; tous les autres gardent leur taille.
 */
import type { ScreenShape } from '../layout/screen-shape.ts';
import {
  clampFontScale,
  FONT,
  resolveTypeSize,
  TITLE_TRACKING,
  TYPE,
  type TypeSize,
} from '../theme/typography.ts';
import { TITLE_FACES, type TitleFamily } from './title-metrics.generated.ts';

/** Rôle d'un grand titre dans l'interface. */
export type TitleType = 'part' | 'mass' | 'day';

/** Police de chaque titre, celle qu'`AppText` lui donne. */
const TITLE_FAMILIES: Readonly<Record<TitleType, TitleFamily>> = {
  part: FONT.titleSemiBold,
  mass: FONT.titleMedium,
  day: FONT.titleMedium,
};

/** Une lettre hors de la table compte pour la plus large : le titre serait trop petit, jamais coupé. */
const UNKNOWN_ADVANCE = 1000;

/** Titre à poser, et la place qu'il a. */
export type TitleFit = {
  readonly title: string;
  /** Largeur de la colonne, en dp. */
  readonly columnWidth: number;
  /** Pixels par dp. */
  readonly density: number;
};

/** Taille et resserrement en dp, réglage du téléphone compris. */
export type TitleStyle = {
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly letterSpacing?: number;
};

/** Largeur d'un mot dans la police d'un titre, en corps, sans l'interlettrage. */
export function measureTitleWord(word: string, type: TitleType): number {
  const { advances, kerning } = TITLE_FACES[TITLE_FAMILIES[type]];
  const letters = [...word];
  const units = letters.map(
    (letter, index) =>
      (advances[letter] ?? UNKNOWN_ADVANCE) + (kerning[letter]?.[letters[index + 1] ?? ''] ?? 0),
  );
  return units.reduce((total, unit) => total + unit, 0) / 1000;
}

/** Plus grand corps, en dp, où chaque mot du titre tient sur une ligne. */
function computeLargestSize(type: TitleType, fit: TitleFit, letterSpacing: number): number {
  // La mise en page arrondit la colonne au pixel : un pixel de réserve.
  const room = fit.columnWidth - 1 / fit.density;
  const sizes = fit.title
    .split(' ')
    .filter((word) => word !== '')
    .map((word) => (room - letterSpacing * [...word].length) / measureTitleWord(word, type));
  return Math.min(...sizes);
}

/**
 * Taille d'un titre pour sa colonne. L'interlettrage est rendu avec elle : il compte dans la largeur.
 * @param size Taille voulue, si ce n'est pas celle de l'interface.
 */
export function resolveTitleSize(
  type: TitleType,
  shape: Pick<ScreenShape, 'width' | 'fontScale'>,
  fit: TitleFit,
  size: TypeSize = TYPE[type],
): TitleStyle {
  const wanted = Math.min(size.size * clampFontScale(shape.fontScale), shape.width * (size.widthShare ?? 1));
  // Même resserrement qu'`AppText`, qui le compte sur la taille de l'interface.
  const tracking = TITLE_TRACKING[type] ?? 0;
  const letterSpacing = tracking * resolveTypeSize(type, shape.fontScale, shape.width).fontSize;
  const largest = computeLargestSize(type, fit, letterSpacing);
  // Android arrondit le corps au pixel du dessus : c'est ce corps-là qui doit tenir.
  const drawn = Math.ceil(wanted * fit.density) / fit.density;
  const fontSize = drawn <= largest ? wanted : largest - 1 / fit.density;
  return {
    fontSize,
    lineHeight: fontSize * size.leading,
    ...(letterSpacing === 0 ? {} : { letterSpacing }),
  };
}

const PAGE_TITLE = {
  phone: { size: 36, widthShare: 0.125, leading: 1.1 },
  tablet: { size: 48, widthShare: 0.125, leading: 1.1 },
} as const satisfies Record<string, TypeSize>;

/** Titre au milieu d'une page de titre : la messe, une heure de l'office (maquette C). */
export const resolvePageTitle = (
  shape: Pick<ScreenShape, 'width' | 'fontScale' | 'isTablet'>,
  fit: TitleFit,
): TitleStyle => resolveTitleSize('part', shape, fit, shape.isTablet ? PAGE_TITLE.tablet : PAGE_TITLE.phone);
