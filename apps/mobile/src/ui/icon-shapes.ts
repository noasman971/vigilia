/** Icônes dessinées pour Vigilia (maquettes C et D), sur une grille de 24. */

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
  home: [{ d: 'M4 11.5L12 4l8 7.5M6 10v10h12V10M10 20v-6h4v6' }],
  bible: [
    { d: 'M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14M16 8v5M14.5 10h3' },
  ],
  search: [{ center: [10.5, 10.5], radius: 6.5 }, { d: 'M15.5 15.5l5 5' }],
  person: [{ center: [12, 8], radius: 4 }, { d: 'M4.5 20.500c.6-4 3.6-6 7.5-6s6.9 2 7.5 6' }],
  heart: [
    {
      d: 'M12 20C6 15.5 3.5 12.5 3.5 9a4.3 4.3 0 0 1 8.5-1.400A4.3 4.3 0 0 1 20.5 9c0 3.5-2.5 6.5-8.5 11z',
      fill: 'active',
    },
  ],
  bookmark: [{ d: 'M7 4h10v16l-5-4-5 4z', fill: 'active' }],
  pen: [{ d: 'M5 20c1-7 5-13 14-16-1 8-5 12-11 12M5 20l5-7' }],
  copy: [{ d: 'M9 8h11v12H9zM15 8V4H4v12h5' }],
  share: [{ d: 'M12 15V3.500M8 7.500l4-4 4 4M8 11H5v9.500h14V11h-3' }],
  note: [{ d: 'M5 5.500h14v10h-7.500L7.5 19v-3.500H5zM8.5 9h7M8.5 12h4.5' }],
  close: [{ d: 'M7 7l10 10M17 7L7 17' }],
  arrowLeft: [{ d: 'M19 12H5M11 6l-6 6 6 6' }],
  menu: [{ d: 'M4 7h16M4 12h16M4 17h10' }],
  check: [{ d: 'M5 12.500l4.5 4.500L19 7.5' }],
  bell: [{ d: 'M6 17c1.5-1.5 1.5-3 1.5-6a4.5 4.5 0 0 1 9 0c0 3 0 4.5 1.5 6zM10.5 20h3M12 4v2.5' }],
  list: [
    {
      d: 'M5 6l1.500 1.500L9 5M12 6.500h8M5 12l1.500 1.500L9 11M12 12.500h8M5 18l1.500 1.500L9 17M12 18.500h8',
    },
  ],
  banner: [{ d: 'M6 4v16M6 5h11l-2 3.500 2 3.500H6' }],
  target: [
    { center: [12, 12], radius: 6.5 },
    { center: [12, 12], radius: 1.6, fill: 'always' },
    { d: 'M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22' },
  ],
  minus: [{ d: 'M5 12h14' }],
  plus: [{ d: 'M5 12h14M12 5v14' }],
  listen: [
    { d: 'M4 9.5h3.500l5-4.500v14l-5-4.500H4z' },
    { d: 'M15.5 9a4.2 4.2 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11' },
  ],
  play: [{ d: 'M8 5.500l11 6.500-11 6.500z', fill: 'always' }],
  pause: [{ d: 'M9 6v12M15 6v12', strokeWidth: 3 }],
  previousSentence: [{ d: 'M18 6.500v11L9 12z', fill: 'always' }, { d: 'M6.5 6.500v11' }],
  nextSentence: [{ d: 'M6 6.500v11L15 12z', fill: 'always' }, { d: 'M17.5 6.500v11' }],
} as const satisfies Readonly<Record<string, readonly IconShape[]>>;

/** Nom d'une icône. */
export type IconName = keyof typeof ICON_SHAPES;
