/** Icônes dessinées pour Vigilia (maquette C), sur une grille de 24. */

/** Un trait d'icône ; sans précision, il suit l'épaisseur commune et n'est pas rempli. */
export type IconShape = {
  readonly strokeWidth?: number;
  readonly dash?: string;
  /** `always` : plein. `active` : plein seulement si l'icône est dite active. */
  readonly fill?: 'always' | 'active';
} & ({ readonly d: string } | { readonly center: readonly [x: number, y: number]; readonly radius: number });

export const ICON_GRID = 24;
export const ICON_STROKE = 1.6;

export const ICON_SHAPES = {
  day: [{ d: 'M12 2v7' }, { center: [12, 14], radius: 5 }, { d: 'M9.5 21.5h5' }],
  mass: [
    { d: 'M6.5 6.5h11c0 5-2 8-5.5 8s-5.5-3-5.5-8z' },
    { d: 'M12 14.5v5.5M8 21h8' },
    { d: 'M12 1.2v3M10.5 2.7h3' },
  ],
  office: [
    {
      d: 'M12 6c-2.5-2-5.5-2-8.5-1.5v14c3-.5 6-.5 8.5 1.5 2.5-2 5.5-2 8.5-1.5v-14c-3-.5-6-.5-8.5 1.5zM12 6v14',
    },
  ],
  prayers: [
    { center: [12, 8], radius: 5.7, dash: '0.1 3.48', strokeWidth: 2.8 },
    { d: 'M12 14.5v7.5M9.7 17h4.6' },
  ],
  calendar: [{ d: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5V7M15.5 3.5V7' }],
  settings: [
    { d: 'M4 7h8M17 7h3M4 17h3M12 17h8' },
    { center: [14.5, 7], radius: 2.3 },
    { center: [9.5, 17], radius: 2.3 },
  ],
  parts: [
    { d: 'M6 3v18' },
    { center: [6, 12], radius: 2.2, fill: 'always' },
    { d: 'M12 6h8M12 12h8M12 18h8' },
  ],
  up: [{ d: 'M6 14.5l6-6 6 6' }],
  down: [{ d: 'M6 9.5l6 6 6-6' }],
  left: [{ d: 'M14.5 6l-6 6 6 6' }],
  right: [{ d: 'M9.5 6l6 6-6 6' }],
  help: [
    { center: [12, 12], radius: 9 },
    { d: 'M9.3 9.6c0-3.6 5.6-3.4 5.6-.2 0 2.2-2.9 2.2-2.9 4.4' },
    { d: 'M12 17v.1', strokeWidth: 2.4 },
  ],
  church: [
    { d: 'M12 2v4' },
    { d: 'M12 6c2.5 3.5 4.5 5.6 4.5 8.6a4.5 4.5 0 0 1-9 0C7.5 11.6 9.5 9.5 12 6z', fill: 'active' },
    { d: 'M8 21.5h8' },
  ],
  return: [{ d: 'M8.5 5L4 9.5 8.5 14' }, { d: 'M4 9.5h10.5a5 5 0 0 1 0 10H10' }],
  minus: [{ d: 'M5 12h14' }],
  plus: [{ d: 'M5 12h14M12 5v14' }],
} as const satisfies Readonly<Record<string, readonly IconShape[]>>;

/** Nom d'une icône. */
export type IconName = keyof typeof ICON_SHAPES;
