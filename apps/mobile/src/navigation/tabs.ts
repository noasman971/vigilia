/** Les cinq onglets de la barre, leur ordre selon la main, et la place de leurs noms. */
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
 * Onglets de la barre. `labelEm` : largeur du nom dans Noto Sans 600, en part du corps, avec un peu de réserve
 * (`test/navigation/bottom-bars.test.ts` la confronte à la police).
 */
export const TABS = [
  { name: 'today', path: '/', label: 'Accueil', labelEm: 3.86, icon: 'home' },
  { name: 'bible', path: '/bible', label: 'Bible', labelEm: 2.62, icon: 'bible' },
  { name: 'discover', path: '/decouvrir', label: 'Découvrir', labelEm: 5.12, icon: 'search' },
  { name: 'mass', path: '/messe', label: 'Messe', labelEm: 3.44, icon: 'mass' },
  { name: 'me', path: '/moi', label: 'Moi', labelEm: 1.95, icon: 'person' },
] as const satisfies readonly {
  readonly name: string;
  readonly path: string;
  readonly label: string;
  readonly labelEm: number;
  readonly icon: IconName;
}[];

export type Tab = (typeof TABS)[number];

/**
 * Écrans sous la barre d'onglets sans y avoir leur case : ils s'ouvrent d'une carte. `parent` : l'onglet allumé
 * pendant qu'on y est.
 */
export const HIDDEN_TABS = [
  { name: 'office', path: '/office', parent: 'discover' },
  { name: 'prayers', path: '/prieres', parent: 'discover' },
] as const satisfies readonly {
  readonly name: string;
  readonly path: string;
  readonly parent: Tab['name'];
}[];

/** Case d'une rangée : `share` est sa part de la largeur. */
export type TabCell = { readonly tab: Tab; readonly share: number };

const [TODAY, BIBLE, DISCOVER, MASS, ME] = TABS;

const ONE_ROW: readonly TabCell[] = TABS.map((tab) => ({ tab, share: 1 }));
/** Place de l'icône et des blancs à côté d'un nom, en part de son corps, sur deux rangées. */
const BESIDE_EM = 2;
/** Sur deux rangées, chaque case suit la longueur de son nom : la place libre va où il en manque. */
const shareByName = (tab: Tab): TabCell => ({ tab, share: tab.labelEm + BESIDE_EM });
const TWO_ROWS: readonly (readonly TabCell[])[] = [
  [TODAY, BIBLE, ME].map(shareByName),
  [DISCOVER, MASS].map(shareByName),
];

/** Rangées d'onglets, de gauche à droite ; en miroir de la main gauche. */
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
  labelEm * TYPE.tab.size * fontScale;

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

/** Largeur sous laquelle un nom serait coupé, les cinq onglets sur une rangée, icônes au-dessus. */
export const measureLeastTabs = (shape: ScreenShape): number =>
  Math.max(
    ...ONE_ROW.map(
      ({ tab, share }) => ((measureLabel(tab, shape) + 2 * SPACE[1]) * sumShares(ONE_ROW)) / share,
    ),
  );
