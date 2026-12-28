/** Grille du chapelet dessiné (maquette du 26 décembre 2026), et ce qu'un dessin contient. Pur. */

/** Fenêtre du dessin, et cercle du tour. */
export const RING_VIEW = { x: 45, y: 0, width: 230, height: 362 } as const;
export const RING_CIRCLE = { x: 160, y: 108, radius: 101 } as const;
export const RING_MEDAL = { x: 160, y: 211, rx: 8, ry: 9.5 } as const;

/** Largeur du dessin, pour sa hauteur. */
export const measureRingWidth = (ringHeight: number): number =>
  (ringHeight * RING_VIEW.width) / RING_VIEW.height;

/** Chapelet à dessiner : ses grains, sa croix et son fil. */
export type RingDrawing = {
  readonly beads: readonly RingBead[];
  readonly cross: BeadState;
  readonly medal: BeadState;
  readonly crossPath: string;
  readonly cordPath: string;
  /** Hauteur dans la grille du dessin. */
  readonly height: number;
};

export type BeadState = 'said' | 'now' | 'next';

export type RingBead = {
  readonly key: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly state: BeadState;
};
