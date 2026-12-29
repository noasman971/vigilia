/** Hauteurs du panneau posé sur la carte des églises. Pur. */

/** Bas : ses premiers mots. Milieu : quelques églises, la carte au-dessus. Haut : la liste, sous le champ. */
export type PanelPosition = 'low' | 'middle' | 'high';
export type PanelHeights = Readonly<Record<PanelPosition, number>>;

const POSITIONS: readonly PanelPosition[] = ['low', 'middle', 'high'];
/** Part de l'écran au milieu : la carte garde la plus grande. */
const MIDDLE_SHARE = 0.44;
/** Un panneau lancé continue comme s'il glissait encore ce temps-là, en secondes. */
const THROW = 0.18;

type PanelRoom = {
  /** Hauteur de la carte. */
  readonly room: number;
  /** Bas du champ de recherche. */
  readonly top: number;
  /** Hauteur de la tête du panneau. */
  readonly header: number;
};

export function measurePanel({ room, top, header }: PanelRoom): PanelHeights {
  const low = Math.min(header, room);
  const high = Math.max(low, room - top);
  return { low, middle: Math.min(high, Math.max(low, Math.round(room * MIDDLE_SHARE))), high };
}

/** Où s'arrête un panneau lâché à cette hauteur. Worklet : le doigt vient de se lever. */
export function settlePanel(height: number, velocity: number, heights: PanelHeights): PanelPosition {
  'worklet';
  const goal = height + velocity * THROW;
  const [low, middle, high] = [heights.low, heights.middle, heights.high].map((own) => Math.abs(own - goal));
  if (low !== undefined && low <= (middle ?? 0) && low <= (high ?? 0)) return 'low';
  return (middle ?? 0) <= (high ?? 0) ? 'middle' : 'high';
}

/** Un cran plus haut (1) ou plus bas (-1). */
export function movePanel(position: PanelPosition, step: 1 | -1): PanelPosition {
  return POSITIONS[POSITIONS.indexOf(position) + step] ?? position;
}

/** Hauteur de carte qu'il couvre pour la liste. Tout en haut, celle du milieu : la liste ne change pas en montant. */
export const selectCoverHeight = (position: PanelPosition, heights: PanelHeights): number =>
  position === 'low' ? heights.low : heights.middle;
