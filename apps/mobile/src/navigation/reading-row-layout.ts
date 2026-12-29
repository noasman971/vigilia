/** Mesures de la barre de lecture flottante (flèches, nom du lieu, « Aa ») dans une largeur donnée. Pur. */
import type { ScreenShape } from '../layout/screen-shape.ts';
import { SPACE, TARGET } from '../theme/tokens.ts';
import { TYPE } from '../theme/typography.ts';

export type ReadingRowLayout = {
  /** Largeur de la pastille, sans ses marges de côté. */
  readonly width: number;
  /** Hauteur de la pastille : deux lignes de nom, ou un nom et « puis Kyrie ». */
  readonly height: number;
  /** Blanc sous la pastille, au-dessus des onglets. */
  readonly gapBelow: number;
  /** Blanc gardé entre la fin du texte et la pastille. */
  readonly gapAbove: number;
  readonly arrowWidth: number;
  readonly aaWidth: number;
  /** Faux : le petit chevron laisse sa place au nom. */
  readonly hasChevron: boolean;
  /** Largeur que peut prendre le nom du lieu. */
  readonly nameRoom: number;
  /** Corps du nom, en dp : celui d'un bouton, ou moins si le plus long mot n'y tenait pas entier. */
  readonly nameSize: number;
  /** Corps de « puis Kyrie », en dp. */
  readonly nextSize: number;
};

/** Marge de chaque côté de la barre, en dp. */
export const READING_ROW_SIDE = 10;
/** Blanc entre les bouts ronds de la pastille et ses boutons. */
export const READING_ROW_PADDING = SPACE[1];
/** Blanc entre le nom et son chevron. */
export const CHEVRON_GAP = SPACE[1];
/** Côté du chevron, en dp à 100 %. */
export const CHEVRON_SIZE = 17;
/** Interligne des deux lignes de la barre. */
export const NAME_LEADING = 1.25;

/** Corps de « puis Kyrie », en part de celui du nom. */
const NEXT_RATIO = 0.9;

const MAX_WIDTH = 600;
const LEAST_HEIGHT = 50;
/** Largeur du bouton des réglages de lecture, en dp à 100 %. */
const AA_WIDTH = 25.6;

/**
 * Largeurs mesurées dans Noto Sans 600, en part du corps. `word` : « Postcommunion », le mot le plus long.
 * `line` : « Prières au bas de l'autel », le nom courant le plus long.
 */
const WIDTH_EM = { word: 8, line: 11.6 } as const;
/** Blanc après le nom (`reading-row.tsx`), en part du corps. */
const SLACK_EM = 0.26;

/** Place qu'il faut à la barre, marges comprises, pour ne couper aucun mot. */
export const measureLeastReadingRow = (shape: ScreenShape): number =>
  2 * READING_ROW_SIDE +
  measureCommands(shape, TARGET.minimum) +
  (WIDTH_EM.word + SLACK_EM) * TYPE.label.size * shape.fontScale;

/** Barre de lecture dans `room` dp ; `sharesLine` : les onglets sont à côté d'elle. */
export function describeReadingRow(shape: ScreenShape, room: number, sharesLine: boolean): ReadingRowLayout {
  const { fontScale } = shape;
  const width = Math.min(MAX_WIDTH, room - 2 * READING_ROW_SIDE);
  const size = TYPE.label.size * fontScale;
  const chevron = CHEVRON_SIZE * fontScale + CHEVRON_GAP;
  const roomBeside = (arrowWidth: number) => width - measureCommands(shape, arrowWidth);
  // Un long nom passe avant les grandes flèches, et un mot entier avant le chevron.
  const isRoomy = roomBeside(TARGET.normal) - chevron >= (WIDTH_EM.line + SLACK_EM) * size;
  const arrowWidth = isRoomy ? TARGET.normal : TARGET.minimum;
  const hasChevron = roomBeside(arrowWidth) - chevron >= (WIDTH_EM.word + SLACK_EM) * size;
  const nameRoom = roomBeside(arrowWidth) - (hasChevron ? chevron : 0);
  const nameSize = Math.min(size, nameRoom / (WIDTH_EM.word + SLACK_EM));
  // Couché, en grand texte, la barre et les onglets s'empilent : les blancs se serrent.
  const isTight = sharesLine || shape.isShort;
  return {
    width,
    height: Math.max(LEAST_HEIGHT, 2 * nameSize * NAME_LEADING + 2 * SPACE[1]),
    gapBelow: isTight ? SPACE[1] : SPACE[3],
    gapAbove: isTight ? SPACE[1] : SPACE[2],
    arrowWidth,
    aaWidth: measureAa(shape),
    hasChevron,
    nameRoom,
    nameSize,
    nextSize: nameSize * NEXT_RATIO,
  };
}

const measureAa = ({ fontScale }: ScreenShape): number =>
  Math.max(TARGET.normal, AA_WIDTH * fontScale + 2 * SPACE[1]);

/** Place prise par tout ce qui n'est ni le nom ni son chevron. */
const measureCommands = (shape: ScreenShape, arrowWidth: number): number =>
  2 * READING_ROW_PADDING + 2 * arrowWidth + measureAa(shape);

/** Largeur d'une lettre dans Noto Sans 600, en part du corps, arrondie au-dessus. */
function estimateLetter(letter: string): number {
  if (/[\s.,;:!'’ijlIïî()]/u.test(letter)) return 0.31;
  if (/[frt-]/u.test(letter)) return 0.43;
  if (/[mwMWŒœÆæ]/u.test(letter)) return 0.95;
  if (/[\p{Lu}]/u.test(letter)) return 0.68;
  return 0.6;
}

const measureWords = (words: string): number =>
  [...words].reduce((total, letter) => total + estimateLetter(letter), 0);

/** Vrai si le nom et ce qui le suit (« puis Kyrie ») tiennent d'un trait dans la barre : rien ne s'y coupe au milieu d'un mot. */
export function fitsBeside(
  name: string,
  rest: string,
  { nameRoom, nameSize, nextSize }: Pick<ReadingRowLayout, 'nameRoom' | 'nameSize' | 'nextSize'>,
): boolean {
  return (
    (measureWords(name) + SLACK_EM) * nameSize + (measureWords(rest) + 2 * SLACK_EM) * nextSize <= nameRoom
  );
}
