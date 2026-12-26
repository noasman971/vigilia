/**
 * Jetons du design (docs/design-system.md) : seul endroit où une couleur, une mesure ou une durée est
 * écrite. Aucun composant ne porte de valeur en dur.
 *
 * Valeurs de la maquette C, acceptée par le propriétaire le 23 décembre 2026 : la lumière de la direction B
 * (une lampe qui descend le long d'un fil), la page de missel de la direction A.
 *
 * Fond du thème clair : RGB(244, 239, 228), choisi par le propriétaire le 26 décembre 2026 ; ses blocs, ses barres et ses
 * filets suivent, dans les mêmes tons chauds.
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

/** Rayons. Un bloc n'a qu'un grand coin rond (`large`), du côté du fil. */
export const RADIUS = { small: 4, medium: 12, large: 28, round: 999 } as const;

/** Zones tactiles : jamais moins de 44 dp (WCAG 2.5.8, règle du projet). */
export const TARGET = { minimum: 44, normal: 48, large: 60 } as const;

/** Épaisseurs des traits. */
export const STROKE = { hair: 1, contour: 1.5, medium: 2, strong: 3 } as const;

/** Durées en millisecondes ; 0 partout si le mouvement est réduit (`useMotion`). */
export const DURATION = { short: 120, medium: 240, slow: 700 } as const;

/** Courbe des mouvements, pour `Easing.bezier(...)`. */
export const CURVE = [0.2, 0.7, 0.2, 1] as const;

/** Couleurs d'un thème. */
export type ThemeColors = {
  /** Fond de l'écran : le mur, la pierre, le noir. */
  readonly background: string;
  /** Bloc posé sur le fond. */
  readonly block: string;
  /** Bloc éclairé : feuille, action principale, nappe de la partie lue. */
  readonly blockLit: string;
  /** Barre du bas. */
  readonly rim: string;
  readonly ink: string;
  /** Encre secondaire : au moins 4,5:1 sur chaque fond. */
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
    block: '#faf7f0',
    blockLit: '#fffefb',
    rim: '#e9e2d3',
    ink: '#121a19',
    inkSoft: '#43504c',
    rubric: '#9c1220',
    dropCap: '#9c1220',
    hairline: '#cbc2b0',
    contour: '#5f6f6a',
    selected: '#dad0bc',
    focus: '#0a5a86',
    liturgical: {
      violet: '#6a3d9e',
      white: '#ffffff',
      red: '#b81f2b',
      green: '#2b7a49',
      rose: '#c2557b',
      black: '#121515',
    },
    whiteGlow: '#ffcf87',
  },
  dark: {
    background: '#0a0f11',
    block: '#111819',
    blockLit: '#1a2325',
    rim: '#0e1416',
    ink: '#e2e7e3',
    inkSoft: '#98a6a2',
    rubric: '#f18a7f',
    dropCap: '#f18a7f',
    hairline: '#2b3739',
    contour: '#728481',
    selected: '#2c3a3d',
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
    background: '#060301',
    block: '#0c0703',
    blockLit: '#150d06',
    rim: '#0a0502',
    ink: '#cf9b5f',
    inkSoft: '#a37746',
    rubric: '#dc6238',
    dropCap: '#cf9b5f',
    hairline: '#2f2010',
    contour: '#80603a',
    selected: '#2d1d0d',
    focus: '#e8b878',
    liturgical: {
      violet: '#94607a',
      white: '#d8b98c',
      red: '#c4452b',
      green: '#6f8a48',
      rose: '#c47f78',
      black: '#000000',
    },
    whiteGlow: '#d8b98c',
  },
};
