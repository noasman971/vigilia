/** Mesures de la rangée de lecture (« Parties », flèches, « Aa ») dans une largeur donnée. Pur. */
import { selectScreenMargins, type ScreenShape } from '../layout/screen-shape.ts';
import { SPACE, STROKE, TARGET } from '../theme/tokens.ts';
import { TYPE } from '../theme/typography.ts';
import { RIM_ICON_SIZE } from './tabs.ts';

type Spacing = {
  /** Marge de « Parties », du côté du bord. */
  readonly start: number;
  /** Blanc après le nom du lieu. */
  readonly nameGap: number;
  readonly arrowWidth: number;
  /** Blanc avant le filet de « Aa ». */
  readonly aaGap: number;
  /** Marge de chaque côté de « Aa ». */
  readonly aaPadding: number;
};

export type ReadingRowLayout = Spacing & {
  /** Hauteur, filet compris, sans la ligne « Revenir à ». */
  readonly height: number;
  /** Faux : l'icône de « Parties » laisse sa place aux noms. */
  readonly hasIcon: boolean;
  /** Lignes que peut prendre le nom du lieu ; 0 : la rangée ne dit que « Parties ». */
  readonly nameLines: 0 | 1 | 2;
  readonly labelLineHeight: number;
  readonly nameLineHeight: number;
};

const ROOMY = { nameGap: SPACE[2], arrowWidth: 52, aaGap: SPACE[4], aaPadding: SPACE[4] } as const;
const TIGHT: Spacing = {
  start: SPACE[3],
  nameGap: SPACE[1],
  arrowWidth: TARGET.normal,
  aaGap: SPACE[3],
  aaPadding: SPACE[3],
};
/** Blanc entre l'icône et les noms. */
export const PARTS_ICON_GAP = SPACE[3];

/** Largeur de « Aa » (`ui/aa-mark.tsx`), en dp à 100 %. */
const AA_WIDTH = 26.1;

/**
 * Largeurs mesurées dans EB Garamond 600, en part du corps. `word` : « Postcommunion » et « Communicantes », les
 * mots les plus longs ; tout autre nom de la messe y tient sur deux lignes. `line` : le plus long nom, d'un trait.
 */
const WIDTH_EM = { label: 2.76, word: 6.75, line: 11.6 } as const;

/** Interlignes serrés de la maquette C : trois lignes tiennent dans une barre basse. */
const LEADING = { label: 1.1, name: 1.15 } as const;

/** Largeur sous laquelle un nom de lieu serait coupé au milieu d'un mot. */
export const measureLeastReadingRow = (shape: ScreenShape): number =>
  measureCommands(shape, TIGHT) + measureName(WIDTH_EM.word, shape);

/** Rangée de lecture dans `width` dp ; `sharesLine` : les onglets sont à côté d'elle. */
export function describeReadingRow(shape: ScreenShape, width: number, sharesLine: boolean): ReadingRowLayout {
  const icon = RIM_ICON_SIZE * shape.fontScale + PARTS_ICON_GAP;
  const roomBeside = (spacing: Spacing) => width - measureCommands(shape, spacing);
  // Le nom passe avant l'icône, et l'icône avant les grands blancs.
  const hasName = !shape.isVeryNarrow && roomBeside(TIGHT) >= measureName(WIDTH_EM.word, shape);
  const least = hasName
    ? measureName(WIDTH_EM.word, shape)
    : WIDTH_EM.label * TYPE.small.size * shape.fontScale;
  const roomy = { ...ROOMY, start: selectStart(shape, sharesLine) };
  const spacing = roomBeside(roomy) - icon >= least ? roomy : TIGHT;
  const hasIcon = roomBeside(spacing) - icon >= least;
  const nameRoom = roomBeside(spacing) - (hasIcon ? icon : 0);
  const isNameShort = nameRoom >= measureName(WIDTH_EM.line, shape);
  const nameLines = !hasName ? 0 : isNameShort ? 1 : 2;
  const labelLineHeight = TYPE.small.size * shape.fontScale * LEADING.label;
  const nameLineHeight = TYPE.ui.size * shape.fontScale * LEADING.name;
  const text = labelLineHeight + nameLines * nameLineHeight + 2 * SPACE[1];
  const height = Math.max(hasName ? TARGET.large : TARGET.normal, text) + STROKE.hair;
  return { ...spacing, height, hasIcon, nameLines, labelLineHeight, nameLineHeight };
}

const measureName = (em: number, { fontScale }: ScreenShape): number => em * TYPE.ui.size * fontScale;

/** Place prise par tout ce qui n'est ni les noms ni leur icône. */
const measureCommands = ({ fontScale }: ScreenShape, spacing: Spacing): number =>
  spacing.start +
  spacing.nameGap +
  2 * spacing.arrowWidth +
  spacing.aaGap +
  STROKE.hair +
  2 * spacing.aaPadding +
  AA_WIDTH * fontScale;

function selectStart(shape: ScreenShape, sharesLine: boolean): number {
  if (sharesLine) return SPACE[6];
  if (!shape.isTablet) return SPACE[4];
  const { rail, margin } = selectScreenMargins(shape);
  return rail + margin;
}
