/**
 * Jetons du design (docs/design-system.md) : seul endroit où une couleur, une mesure ou une durée est
 * écrite. Aucun composant ne porte de valeur en dur.
 *
 * Valeurs de la maquette du 26 décembre 2026 (« code le ») : fond crème RGB(244, 239, 228), barre du bas brune, gravures
 * à l'encre du jour. La couleur du jour et celles des rubriques de l'app sont dans `day-palette.ts`.
 */
import type { LiturgicalColor } from '@vigilia/liturgy-engine';

/** Thèmes de l'app. `church` (« Église ») : très peu de lumière, presque pas de bleu. */
export const THEME_NAMES = ['light', 'dark', 'church'] as const;

/** Thème de l'app. */
export type ThemeName = (typeof THEME_NAMES)[number];

/** Espacements, par pas de 4 dp. La clé est le nombre de pas. */
export const SPACE = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  7: 28,
  8: 32,
  10: 40,
  12: 48,
  14: 56,
  16: 64,
  18: 72,
  20: 80,
  24: 96,
} as const;

/** Rayons : `card` pour une carte ou une gravure, `large` pour le calendrier et une feuille. */
export const RADIUS = { small: 4, medium: 12, card: 18, large: 24, round: 999 } as const;

/** Zones tactiles : jamais moins de 44 dp (WCAG 2.5.8, règle du projet). */
export const TARGET = { minimum: 44, normal: 48, large: 60 } as const;

/** Épaisseurs des traits. */
export const STROKE = { hair: 1, contour: 1.5, medium: 2, strong: 3 } as const;

/** Durées en millisecondes ; 0 partout si le mouvement est réduit (`useMotion`). */
export const DURATION = { short: 120, medium: 240, page: 420, slow: 700 } as const;

/** Courbe des mouvements, pour `Easing.bezier(...)`. */
export const CURVE = [0.2, 0.7, 0.2, 1] as const;
/** Courbe d'une page ou d'une feuille qui glisse. */
export const SLIDE_CURVE = [0.32, 0.72, 0, 1] as const;

/** Couleurs d'un thème. */
export type ThemeColors = {
  /** Fond de l'écran : le mur, la pierre, le noir. */
  readonly background: string;
  /** Papier d'une gravure. */
  readonly paper: string;
  /** Bloc posé sur le fond. */
  readonly block: string;
  /** Bloc éclairé : feuille, action principale, nappe de la partie lue. */
  readonly blockLit: string;
  /** Barre du bas. */
  readonly rim: string;
  /** Encre posée sur la barre du bas. */
  readonly onRim: string;
  /** La même, pour un onglet au repos : au moins 4,5:1. */
  readonly onRimSoft: string;
  readonly ink: string;
  /** Encre secondaire : au moins 4,5:1 sur la page et les blocs. Sur `selected`, écrire à l'encre pleine. */
  readonly inkSoft: string;
  /** Rubriques et signes. */
  readonly rubric: string;
  /** Lettrine : rubrique, sauf dans le thème église (l'œil va au texte). */
  readonly dropCap: string;
  /** Filet discret, sans rôle d'information. */
  readonly hairline: string;
  /** Contour utile : au moins 3:1. */
  readonly contour: string;
  /** Fond d'un élément choisi. */
  readonly selected: string;
  readonly focus: string;
  /** Pastilles des couleurs liturgiques. */
  readonly liturgical: Readonly<Record<LiturgicalColor, string>>;
  /** Lueur d'un jour blanc : une flamme ; la pastille, elle, reste blanche. */
  readonly whiteGlow: string;
};

/** Couleurs des trois thèmes. */
export const COLORS: Readonly<Record<ThemeName, ThemeColors>> = {
  light: {
    background: '#f4efe4',
    paper: '#f4efe4',
    block: '#ebe4d3',
    blockLit: '#f9f5ec',
    rim: '#1c1813',
    onRim: '#f4efe4',
    onRimSoft: '#b9b0a0',
    ink: '#1c1813',
    inkSoft: '#655c4d',
    rubric: '#a01c1c',
    dropCap: '#a01c1c',
    hairline: '#c9bfaa',
    contour: '#7f7461',
    selected: '#dcd2bc',
    focus: '#0a5a86',
    liturgical: {
      violet: '#4d2569',
      white: '#fffdf7',
      red: '#a01c1c',
      green: '#2c5c3a',
      rose: '#d99ab2',
      black: '#1c1813',
    },
    whiteGlow: '#ffcf87',
  },
  dark: {
    background: '#17130e',
    paper: '#d7d2c9',
    block: '#241e16',
    blockLit: '#1e1912',
    rim: '#0f0c08',
    onRim: '#ece3d0',
    onRimSoft: '#a2967f',
    ink: '#ece3d0',
    inkSoft: '#b3a68f',
    rubric: '#e58a7a',
    dropCap: '#e58a7a',
    hairline: '#3b3226',
    contour: '#85775f',
    selected: '#3b3226',
    focus: '#9ccbe8',
    liturgical: {
      violet: '#a78be0',
      white: '#f3f4ee',
      red: '#ec6158',
      green: '#62b985',
      rose: '#ea98b2',
      black: '#000000',
    },
    whiteGlow: '#f4cfa3',
  },
  church: {
    background: '#0a0705',
    paper: '#0a0705',
    block: '#150e09',
    blockLit: '#150e09',
    rim: '#150e09',
    onRim: '#c99a63',
    onRimSoft: '#a37c52',
    ink: '#c99a63',
    inkSoft: '#a37c52',
    rubric: '#cf6247',
    dropCap: '#cf6247',
    hairline: '#33241a',
    contour: '#80603a',
    selected: '#2d1d0d',
    focus: '#e8b878',
    liturgical: {
      violet: '#a06884',
      white: '#d8b98c',
      red: '#d34a2e',
      green: '#6f8a48',
      rose: '#c47f78',
      black: '#000000',
    },
    whiteGlow: '#d8b98c',
  },
};

/** Couleurs du fond de carte. */
export type MapColors = {
  readonly water: string;
  readonly garden: string;
  readonly road: string;
  readonly roadEdge: string;
};

export const MAP_COLORS: Readonly<Record<ThemeName, MapColors>> = {
  light: { water: '#bfd0d4', garden: '#d9dfbd', road: '#fffdf7', roadEdge: '#cdbf9f' },
  dark: { water: '#14262d', garden: '#23291a', road: '#4b4031', roadEdge: '#15110b' },
  church: { water: '#0b1214', garden: '#17150a', road: '#38271a', roadEdge: '#0a0705' },
};

/** Ombres de ce qui est posé sur la carte : un bouton, puis le panneau du bas. */
export const MAP_SHADOW = { button: '0 2px 8px #00000038', panel: '0 -4px 24px #00000033' } as const;
