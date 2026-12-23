/** Les quatre onglets (parcours, « Navigation proposée »), leur ordre selon la main, et la place de leurs noms. */
import type { ScreenShape } from '../layout/screen-shape.ts';
import type { AppSettings } from '../preferences/settings.ts';
import { SPACE } from '../theme/tokens.ts';
import { TYPE } from '../theme/typography.ts';
import type { IconName } from '../ui/icon-shapes.ts';

/** Côté d'une icône des barres, en dp à 100 %. */
export const RIM_ICON_SIZE = 24;
/** Icône plus petite, en part de sa taille, quand la place manque vraiment. */
const TINY_ICON = 0.6;

/**
 * Onglet : `name` le nomme pour le routeur, `path` est sa route, `labelEm` est la largeur de son nom choisi
 * (EB Garamond 600), en part du corps.
 */
export const TABS = [
  { name: 'today', path: '/', label: 'Aujourd’hui', labelEm: 5.06, icon: 'day' },
  { name: 'mass', path: '/messe', label: 'Messe', labelEm: 2.41, icon: 'mass' },
  { name: 'office', path: '/office', label: 'Office', labelEm: 2.62, icon: 'office' },
  { name: 'prayers', path: '/prieres', label: 'Prières', labelEm: 2.81, icon: 'prayers' },
] as const satisfies readonly {
  readonly name: string;
  readonly path: string;
  readonly label: string;
  readonly labelEm: number;
  readonly icon: IconName;
}[];

export type Tab = (typeof TABS)[number];

/** Case d'une rangée : `share` est sa part de la largeur. */
export type TabCell = { readonly tab: Tab; readonly share: number };

const [TODAY, MASS, OFFICE, PRAYERS] = TABS;

/** « Aujourd'hui » est le nom le plus long : sa colonne est plus large. */
const ONE_ROW: readonly TabCell[] = TABS.map((tab) => ({ tab, share: tab === TODAY ? 1.3 : 1 }));
const TWO_ROWS: readonly (readonly TabCell[])[] = [
  [
    { tab: TODAY, share: 1.5 },
    { tab: MASS, share: 1 },
  ],
  [
    { tab: OFFICE, share: 1.5 },
    { tab: PRAYERS, share: 1 },
  ],
];

/**
 * Rangées d'onglets, de gauche à droite. De la main gauche, chaque rangée est en miroir : « Aujourd'hui »
 * et « Messe » gardent leur distance au pouce.
 */
export function arrangeTabs(hand: AppSettings['hand'], isTwoRows: boolean): readonly (readonly TabCell[])[] {
  const rows = isTwoRows ? TWO_ROWS : [ONE_ROW];
  return hand === 'left' ? rows.map((row) => [...row].reverse()) : rows;
}

/** Icône et marges d'un onglet dont l'icône est à côté du nom. */
export function describeTabIcon({ fontScale, isVeryNarrow }: ScreenShape) {
  return {
    size: RIM_ICON_SIZE * fontScale * (isVeryNarrow ? TINY_ICON : 1),
    start: SPACE[isVeryNarrow ? 2 : 4],
    gap: SPACE[2],
  };
}

const sumShares = (row: readonly TabCell[]): number => row.reduce((total, { share }) => total + share, 0);

const measureLabel = ({ labelEm }: Tab, { fontScale }: ScreenShape): number =>
  labelEm * TYPE.small.size * fontScale;

/** Place laissée par le nom d'un onglet posé à `start` du bord de sa case. */
function measureRoomBeside({ tab, share }: TabCell, row: readonly TabCell[], shape: ScreenShape): number {
  const cellWidth = (shape.width * share) / sumShares(row);
  return cellWidth - describeTabIcon(shape).start - measureLabel(tab, shape);
}

/** Vrai si l'icône d'un onglet tient à côté de son nom entier ; sinon le nom reste seul. */
export function hasRoomForIcon(cell: TabCell, row: readonly TabCell[], shape: ScreenShape): boolean {
  const { size, gap } = describeTabIcon(shape);
  return measureRoomBeside(cell, row, shape) >= size + gap;
}

/** Vrai si, sur une seule rangée, chaque nom tient à sa place d'onglet sans icône au-dessus. */
export const fitFlatRow = (shape: ScreenShape): boolean =>
  ONE_ROW.every((cell) => measureRoomBeside(cell, ONE_ROW, shape) >= 0);

/** Largeur sous laquelle un nom serait coupé, les quatre onglets sur une rangée, icônes au-dessus. */
export const measureLeastTabs = (shape: ScreenShape): number =>
  Math.max(
    ...ONE_ROW.map(
      ({ tab, share }) => ((measureLabel(tab, shape) + 2 * SPACE[1]) * sumShares(ONE_ROW)) / share,
    ),
  );
